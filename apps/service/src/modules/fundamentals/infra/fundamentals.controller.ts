import { CurrentUserId } from '@lib/auth/nest'
import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common'

import { toHttpException } from '@/infra/http/to-http-exception'

import { GetPortfolioAnalysisUseCase } from '../application/use-cases/get-portfolio-analysis'
import { GetScreenerUseCase } from '../application/use-cases/get-screener'
import { GetStockAnalysisUseCase } from '../application/use-cases/get-stock-analysis'
import { GetStockInsightUseCase } from '../application/use-cases/get-stock-insight'
import { RequestStockInsightUseCase } from '../application/use-cases/request-stock-insight'
import {
  RequestStockInsightDTO,
  ScreenerParamsDTO,
  TickerParamDTO
} from './fundamentals.dto'

@Controller('fundamentals')
export class FundamentalsController {
  constructor(
    private readonly getPortfolioAnalysisUseCase: GetPortfolioAnalysisUseCase,
    private readonly getScreenerUseCase: GetScreenerUseCase,
    private readonly getStockAnalysisUseCase: GetStockAnalysisUseCase,
    private readonly getStockInsightUseCase: GetStockInsightUseCase,
    private readonly requestStockInsightUseCase: RequestStockInsightUseCase
  ) {}

  /** Ações BR da carteira e da wishlist do usuário, com os 6 filtros */
  @Get('portfolio')
  async portfolio(@CurrentUserId() userId: string) {
    const result = await this.getPortfolioAnalysisUseCase.execute(userId)

    return result.value
  }

  /** Ranking da B3 pelos filtros aprovados */
  @Get('screener')
  async screener(
    @Query() params: ScreenerParamsDTO,
    @CurrentUserId() userId: string
  ) {
    const result = await this.getScreenerUseCase.execute(userId, params)

    return result.value
  }

  /** Análise qualitativa do ticker (pronta, em andamento e última falha) */
  @Get(':ticker/insight')
  async insight(@Param() { ticker }: TickerParamDTO) {
    const result = await this.getStockInsightUseCase.execute(ticker)

    return result.value
  }

  /** Pede a análise qualitativa ao agente (roda em segundo plano) */
  @Post(':ticker/insight')
  async requestInsight(
    @Param() { ticker }: TickerParamDTO,
    @Body() { force }: RequestStockInsightDTO,
    @CurrentUserId() userId: string
  ) {
    const result = await this.requestStockInsightUseCase.execute(
      userId,
      ticker,
      { force }
    )

    if (result.isLeft()) {
      throw toHttpException(result.value)
    }

    return result.value
  }

  @Get(':ticker')
  async stock(@Param() { ticker }: TickerParamDTO) {
    const result = await this.getStockAnalysisUseCase.execute(ticker)

    if (result.isLeft()) {
      throw toHttpException(result.value)
    }

    return result.value
  }
}
