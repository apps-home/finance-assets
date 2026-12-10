import { Injectable } from '@nestjs/common'

import { type Either, right } from '@/core/utils/Either'
import { AssetRepository } from '@/modules/assets/asset/domain/asset.repository'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import { WishlistRepository } from '@/modules/assets/wishlist/domain/wishlist.repository'

import { FiiFundamentalsRepository } from '../../domain/fii-fundamentals.repository'
import { type FiiAnalysis, toFiiAnalysis } from './fii-analysis'
import { SyncFiiFundamentalsUseCase } from './sync-fii-fundamentals'
import {
  latestFetchedAt,
  listTrackedItems,
  type TrackedItem
} from './tracked-items'

export interface FiiPortfolioAnalysisItem extends TrackedItem {
  /** `null` quando o ticker não está no snapshot */
  analysis: FiiAnalysis | null
}

export interface FiiPortfolioAnalysis {
  fetchedAt: Date | null
  items: FiiPortfolioAnalysisItem[]
}

type Response = Either<never, FiiPortfolioAnalysis>

/** Análise dos FIIs do usuário: ativos ativos e itens da wishlist */
@Injectable()
export class GetFiiPortfolioAnalysisUseCase {
  constructor(
    private readonly assetRepository: AssetRepository,
    private readonly wishlistRepository: WishlistRepository,
    private readonly fiiRepository: FiiFundamentalsRepository,
    private readonly syncFiiFundamentals: SyncFiiFundamentalsUseCase
  ) {}

  async execute(userId: string): Promise<Response> {
    const items = await listTrackedItems(
      this.assetRepository,
      this.wishlistRepository,
      userId,
      CategoryType.FII
    )

    if (items.length === 0) {
      return right({ fetchedAt: null, items: [] })
    }

    await this.syncFiiFundamentals.ensureFresh()

    const records = await this.fiiRepository.findByTickers([
      ...new Set(items.map((item) => item.ticker))
    ])
    const byTicker = new Map(records.map((record) => [record.ticker, record]))

    return right({
      fetchedAt: latestFetchedAt(records),
      items: items.map((item) => {
        const record = byTicker.get(item.ticker)

        return { ...item, analysis: record ? toFiiAnalysis(record) : null }
      })
    })
  }
}
