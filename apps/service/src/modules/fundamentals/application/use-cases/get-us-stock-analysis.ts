import { Injectable } from '@nestjs/common'

import { type Either, left, right } from '@/core/utils/Either'

import { UsStockFundamentalsRepository } from '../../domain/us-stock-fundamentals.repository'
import { normalizeUsTicker } from '../../domain/us-ticker'
import { StockFundamentalsNotFoundError } from '../errors/stock-fundamentals-not-found.error'
import { SyncUsFundamentalsUseCase } from './sync-us-fundamentals'
import { toUsStockAnalysis, type UsStockAnalysis } from './us-analysis'

type Response = Either<StockFundamentalsNotFoundError, UsStockAnalysis>

@Injectable()
export class GetUsStockAnalysisUseCase {
  constructor(
    private readonly repository: UsStockFundamentalsRepository,
    private readonly syncFundamentals: SyncUsFundamentalsUseCase
  ) {}

  async execute(ticker: string): Promise<Response> {
    const symbol = normalizeUsTicker(ticker)

    await this.syncFundamentals.execute([symbol])

    const [record] = await this.repository.findByTickers([symbol])

    if (!record) {
      return left(new StockFundamentalsNotFoundError())
    }

    return right(toUsStockAnalysis(record))
  }
}
