import { Injectable } from '@nestjs/common'

import { type Either, left, right } from '@/core/utils/Either'

import { FiiFundamentalsRepository } from '../../domain/fii-fundamentals.repository'
import { FiiFundamentalsNotFoundError } from '../errors/fii-fundamentals-not-found.error'
import { type FiiAnalysis, toFiiAnalysis } from './fii-analysis'
import { SyncFiiFundamentalsUseCase } from './sync-fii-fundamentals'

type Response = Either<FiiFundamentalsNotFoundError, FiiAnalysis>

@Injectable()
export class GetFiiAnalysisUseCase {
  constructor(
    private readonly repository: FiiFundamentalsRepository,
    private readonly syncFiiFundamentals: SyncFiiFundamentalsUseCase
  ) {}

  async execute(ticker: string): Promise<Response> {
    await this.syncFiiFundamentals.ensureFresh()

    const [record] = await this.repository.findByTickers([
      ticker.trim().toUpperCase()
    ])

    if (!record) {
      return left(new FiiFundamentalsNotFoundError())
    }

    return right(toFiiAnalysis(record))
  }
}
