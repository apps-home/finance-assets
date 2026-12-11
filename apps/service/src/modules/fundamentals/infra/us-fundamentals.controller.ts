import { CurrentUserId } from '@lib/auth/nest'
import { Controller, Get, Param } from '@nestjs/common'

import { toHttpException } from '@/infra/http/to-http-exception'

import { GetUsPortfolioAnalysisUseCase } from '../application/use-cases/get-us-portfolio-analysis'
import { GetUsStockAnalysisUseCase } from '../application/use-cases/get-us-stock-analysis'
import { UsTickerParamDTO } from './fundamentals.dto'

@Controller('fundamentals/us')
export class UsFundamentalsController {
  constructor(
    private readonly getUsPortfolioAnalysisUseCase: GetUsPortfolioAnalysisUseCase,
    private readonly getUsStockAnalysisUseCase: GetUsStockAnalysisUseCase
  ) {}

  /** Ações US da carteira e da wishlist do usuário */
  @Get('portfolio')
  async portfolio(@CurrentUserId() userId: string) {
    const result = await this.getUsPortfolioAnalysisUseCase.execute(userId)

    return result.value
  }

  @Get(':ticker')
  async stock(@Param() { ticker }: UsTickerParamDTO) {
    const result = await this.getUsStockAnalysisUseCase.execute(ticker)

    if (result.isLeft()) {
      throw toHttpException(result.value)
    }

    return result.value
  }
}
