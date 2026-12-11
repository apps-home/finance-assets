import { Injectable } from '@nestjs/common'

import { type Either, right } from '@/core/utils/Either'
import { AssetRepository } from '@/modules/assets/asset/domain/asset.repository'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import { WishlistRepository } from '@/modules/assets/wishlist/domain/wishlist.repository'

import { UsStockFundamentalsRepository } from '../../domain/us-stock-fundamentals.repository'
import { normalizeUsTicker } from '../../domain/us-ticker'
import { SyncUsFundamentalsUseCase } from './sync-us-fundamentals'
import {
  latestFetchedAt,
  listTrackedItems,
  type TrackedItem
} from './tracked-items'
import { toUsStockAnalysis, type UsStockAnalysis } from './us-analysis'

export interface UsPortfolioAnalysis {
  fetchedAt: Date | null
  items: Array<TrackedItem & { analysis: UsStockAnalysis | null }>
}

type Response = Either<never, UsPortfolioAnalysis>

/** Análise das ações US da carteira (ativas) e da wishlist do usuário */
@Injectable()
export class GetUsPortfolioAnalysisUseCase {
  constructor(
    private readonly assetRepository: AssetRepository,
    private readonly wishlistRepository: WishlistRepository,
    private readonly fundamentalsRepository: UsStockFundamentalsRepository,
    private readonly syncFundamentals: SyncUsFundamentalsUseCase
  ) {}

  async execute(userId: string): Promise<Response> {
    const items = await listTrackedItems(
      this.assetRepository,
      this.wishlistRepository,
      userId,
      CategoryType.VARIABLE_US
    )

    if (items.length === 0) {
      return right({ fetchedAt: null, items: [] })
    }

    const tickers = [
      ...new Set(items.map((item) => normalizeUsTicker(item.ticker)))
    ]

    await this.syncFundamentals.execute(tickers)

    const records = await this.fundamentalsRepository.findByTickers(tickers)
    const analyses = records.map(toUsStockAnalysis)
    const byTicker = new Map(
      analyses.map((analysis) => [analysis.ticker, analysis])
    )

    return right({
      fetchedAt: latestFetchedAt(analyses),
      items: items.map((item) => ({
        ...item,
        analysis: byTicker.get(normalizeUsTicker(item.ticker)) ?? null
      }))
    })
  }
}
