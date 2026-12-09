import { Injectable } from '@nestjs/common'

import { type Either, left, right } from '@/core/utils/Either'

import { StockFundamentalsRepository } from '../../domain/stock-fundamentals.repository'
import { StockFundamentalsNotFoundError } from '../errors/stock-fundamentals-not-found.error'
import { type StockAnalysis, toStockAnalysis } from './stock-analysis'
import { SyncFundamentalsUseCase } from './sync-fundamentals'

type Response = Either<StockFundamentalsNotFoundError, StockAnalysis>

@Injectable()
export class GetStockAnalysisUseCase {
  constructor(
    private readonly repository: StockFundamentalsRepository,
    private readonly syncFundamentals: SyncFundamentalsUseCase
  ) {}

  async execute(ticker: string): Promise<Response> {
    await this.syncFundamentals.ensureFresh()

    const [record] = await this.repository.findByTickers([
      ticker.trim().toUpperCase()
    ])

    if (!record) {
      return left(new StockFundamentalsNotFoundError())
    }

    return right(toStockAnalysis(record))
  }
}
