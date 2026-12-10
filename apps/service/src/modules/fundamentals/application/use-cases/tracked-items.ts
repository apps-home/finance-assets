import type { AssetRepository } from '@/modules/assets/asset/domain/asset.repository'
import type { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import type { WishlistRepository } from '@/modules/assets/wishlist/domain/wishlist.repository'

export type PortfolioAnalysisSource = 'ASSET' | 'WISHLIST'

export interface TrackedItem {
  source: PortfolioAnalysisSource
  /** Id do ativo ou do item da wishlist */
  id: string
  ticker: string
  name: string
  categoryId: string
}

/** Ativos ativos e itens da wishlist do usuário em categorias de um tipo */
export async function listTrackedItems(
  assetRepository: AssetRepository,
  wishlistRepository: WishlistRepository,
  userId: string,
  type: CategoryType
): Promise<TrackedItem[]> {
  const [assets, wishlist] = await Promise.all([
    assetRepository.list({ userId, type, status: 'ACTIVE' }),
    wishlistRepository.list({ userId, type })
  ])

  return [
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
}

export function latestFetchedAt(records: { fetchedAt: Date }[]): Date | null {
  return records.reduce<Date | null>(
    (latest, record) =>
      !latest || record.fetchedAt > latest ? record.fetchedAt : latest,
    null
  )
}
