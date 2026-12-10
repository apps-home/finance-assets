import { Injectable } from '@nestjs/common'

import { type Either, right } from '@/core/utils/Either'
import { AssetRepository } from '@/modules/assets/asset/domain/asset.repository'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import { WishlistRepository } from '@/modules/assets/wishlist/domain/wishlist.repository'

import { StockFundamentalsRepository } from '../../domain/stock-fundamentals.repository'
import { type StockAnalysis, toStockAnalysis } from './stock-analysis'
import { SyncFundamentalsUseCase } from './sync-fundamentals'
import {
  latestFetchedAt,
  listTrackedItems,
  type TrackedItem
} from './tracked-items'

export interface PortfolioAnalysisItem extends TrackedItem {
  /** `null` quando o ticker não está no snapshot */
  analysis: StockAnalysis | null
}

export interface PortfolioAnalysis {
  fetchedAt: Date | null
  items: PortfolioAnalysisItem[]
}

type Response = Either<never, PortfolioAnalysis>

/**
 * Análise fundamentalista das ações BR do usuário: ativos ativos da carteira e
 * itens da wishlist em categorias de Ações BR.
 */
@Injectable()
export class GetPortfolioAnalysisUseCase {
  constructor(
    private readonly assetRepository: AssetRepository,
    private readonly wishlistRepository: WishlistRepository,
    private readonly fundamentalsRepository: StockFundamentalsRepository,
    private readonly syncFundamentals: SyncFundamentalsUseCase
  ) {}

  async execute(userId: string): Promise<Response> {
    const items = await listTrackedItems(
      this.assetRepository,
      this.wishlistRepository,
      userId,
      CategoryType.VARIABLE_BR
    )

    if (items.length === 0) {
      return right({ fetchedAt: null, items: [] })
    }

    await this.syncFundamentals.ensureFresh()

    const records = await this.fundamentalsRepository.findByTickers([
      ...new Set(items.map((item) => item.ticker))
    ])
    const byTicker = new Map(records.map((record) => [record.ticker, record]))

    return right({
      fetchedAt: latestFetchedAt(records),
      items: items.map((item) => {
        const record = byTicker.get(item.ticker)

        return { ...item, analysis: record ? toStockAnalysis(record) : null }
      })
    })
  }
}
