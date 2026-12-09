import { Injectable } from '@nestjs/common'

import { type Either, right } from '@/core/utils/Either'
import { AssetRepository } from '@/modules/assets/asset/domain/asset.repository'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import { WishlistRepository } from '@/modules/assets/wishlist/domain/wishlist.repository'

import { StockFundamentalsRepository } from '../../domain/stock-fundamentals.repository'
import { type StockAnalysis, toStockAnalysis } from './stock-analysis'
import { SyncFundamentalsUseCase } from './sync-fundamentals'

export type PortfolioAnalysisSource = 'ASSET' | 'WISHLIST'

export interface PortfolioAnalysisItem {
  source: PortfolioAnalysisSource
  /** Id do ativo ou do item da wishlist */
  id: string
  ticker: string
  name: string
  categoryId: string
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
    const type = CategoryType.VARIABLE_BR

    const [assets, wishlist] = await Promise.all([
      this.assetRepository.list({ userId, type, status: 'ACTIVE' }),
      this.wishlistRepository.list({ userId, type })
    ])

    const items: Omit<PortfolioAnalysisItem, 'analysis'>[] = [
      ...assets
        .filter(
          ({ asset, category }) =>
            category.type === type && asset.isActive && asset.ticker
        )
        .map(({ asset, category }) => ({
          source: 'ASSET' as const,
          id: asset.id,
          ticker: asset.ticker.toUpperCase(),
          name: asset.name,
          categoryId: category.id
        })),
      ...wishlist
        .filter(
          ({ wishlist, category }) => category.type === type && wishlist.ticker
        )
        .map(({ wishlist, category }) => ({
          source: 'WISHLIST' as const,
          id: wishlist.id,
          ticker: wishlist.ticker.toUpperCase(),
          name: wishlist.name,
          categoryId: category.id
        }))
    ]

    if (items.length === 0) {
      return right({ fetchedAt: null, items: [] })
    }

    await this.syncFundamentals.ensureFresh()

    const records = await this.fundamentalsRepository.findByTickers([
      ...new Set(items.map((item) => item.ticker))
    ])
    const byTicker = new Map(records.map((record) => [record.ticker, record]))

    const fetchedAt = records.reduce<Date | null>(
      (latest, record) =>
        !latest || record.fetchedAt > latest ? record.fetchedAt : latest,
      null
    )

    return right({
      fetchedAt,
      items: items.map((item) => {
        const record = byTicker.get(item.ticker)

        return { ...item, analysis: record ? toStockAnalysis(record) : null }
      })
    })
  }
}
