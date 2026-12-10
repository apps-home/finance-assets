import { CurrentUserId } from '@lib/auth/nest'
import { Controller, Get, Param, Query } from '@nestjs/common'

import { toHttpException } from '@/infra/http/to-http-exception'

import { GetFiiAnalysisUseCase } from '../application/use-cases/get-fii-analysis'
import { GetFiiPortfolioAnalysisUseCase } from '../application/use-cases/get-fii-portfolio-analysis'
import { GetFiiScreenerUseCase } from '../application/use-cases/get-fii-screener'
import { FiiScreenerParamsDTO, TickerParamDTO } from './fundamentals.dto'

@Controller('fundamentals/fiis')
export class FiiFundamentalsController {
  constructor(
    private readonly getFiiPortfolioAnalysisUseCase: GetFiiPortfolioAnalysisUseCase,
    private readonly getFiiScreenerUseCase: GetFiiScreenerUseCase,
    private readonly getFiiAnalysisUseCase: GetFiiAnalysisUseCase
  ) {}

  /** FIIs da carteira e da wishlist do usuário */
  @Get('portfolio')
  async portfolio(@CurrentUserId() userId: string) {
    const result = await this.getFiiPortfolioAnalysisUseCase.execute(userId)

    return result.value
  }

  /** Ranking dos FIIs da B3 pelos filtros aprovados */
  @Get('screener')
  async screener(
    @Query() params: FiiScreenerParamsDTO,
    @CurrentUserId() userId: string
  ) {
    const result = await this.getFiiScreenerUseCase.execute(userId, params)

    return result.value
  }

  @Get(':ticker')
  async fii(@Param() { ticker }: TickerParamDTO) {
    const result = await this.getFiiAnalysisUseCase.execute(ticker)

    if (result.isLeft()) {
      throw toHttpException(result.value)
    }

    return result.value
  }
}
