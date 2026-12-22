import { CurrentUserId } from '@lib/auth/nest'
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query
} from '@nestjs/common'

import { toHttpException } from '@/infra/http/to-http-exception'

import { DeleteTaxDeclaredPositionUseCase } from '../application/use-cases/delete-tax-declared-position'
import { GetIncomeTaxReportUseCase } from '../application/use-cases/get-income-tax-report'
import { SaveTaxDeclaredPositionUseCase } from '../application/use-cases/save-tax-declared-position'
import {
  IncomeTaxParamsDTO,
  SaveTaxDeclaredPositionDTO
} from './income-tax.dto'

@Controller('income-tax')
export class IncomeTaxController {
  constructor(
    private readonly getIncomeTaxReportUseCase: GetIncomeTaxReportUseCase,
    private readonly saveTaxDeclaredPositionUseCase: SaveTaxDeclaredPositionUseCase,
    private readonly deleteTaxDeclaredPositionUseCase: DeleteTaxDeclaredPositionUseCase
  ) {}

  /** Bens e Direitos e proventos de um ano-calendário */
  @Get()
  async report(
    @Query() params: IncomeTaxParamsDTO,
    @CurrentUserId() userId: string
  ) {
    const result = await this.getIncomeTaxReportUseCase.execute(
      userId,
      params.year
    )

    if (result.isLeft()) {
      throw toHttpException(result.value)
    }

    return result.value
  }

  @Put('declared-positions')
  async saveDeclaredPosition(
    @Body() data: SaveTaxDeclaredPositionDTO,
    @CurrentUserId() userId: string
  ) {
    const result = await this.saveTaxDeclaredPositionUseCase.execute(
      userId,
      data
    )

    if (result.isLeft()) {
      throw toHttpException(result.value)
    }

    return { message: 'Declared position saved successfully' }
  }

  @Delete('declared-positions/:id')
  async removeDeclaredPosition(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUserId() userId: string
  ) {
    const result = await this.deleteTaxDeclaredPositionUseCase.execute(
      userId,
      id
    )

    if (result.isLeft()) {
      throw toHttpException(result.value)
    }

    return { message: 'Declared position deleted successfully' }
  }
}
