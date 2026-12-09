import { Injectable } from '@nestjs/common'

import { type Either, right } from '@/core/utils/Either'
import { AssetRepository } from '@/modules/assets/asset/domain/asset.repository'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import { WishlistRepository } from '@/modules/assets/wishlist/domain/wishlist.repository'

import { MIN_AVG_DAILY_LIQUIDITY } from '../../domain/screening-criteria'
import { StockFundamentalsRepository } from '../../domain/stock-fundamentals.repository'
import { type StockAnalysis, toStockAnalysis } from './stock-analysis'
import { SyncFundamentalsUseCase } from './sync-fundamentals'

export interface ScreenerParams {
  search?: string
  /** Mínimo de filtros aprovados (0 a 6) */
  minPassed?: number
  /** Liquidez média diária mínima em R$ (padrão: 2,5 mi) */
  minLiquidity?: number
}

export interface ScreenerItem extends StockAnalysis {
  inPortfolio: boolean
  inWishlist: boolean
}

export interface Screener {
  fetchedAt: Date | null
  minLiquidity: number
  items: ScreenerItem[]
}

type Response = Either<never, Screener>

/**
 * Ranking da B3: ações com liquidez acima do mínimo, ordenadas pelos filtros
 * aprovados e, no empate, pelo maior dividend yield.
 */
@Injectable()
export class GetScreenerUseCase {
  constructor(
    private readonly fundamentalsRepository: StockFundamentalsRepository,
    private readonly assetRepository: AssetRepository,
    private readonly wishlistRepository: WishlistRepository,
    private readonly syncFundamentals: SyncFundamentalsUseCase
  ) {}

  async execute(
    userId: string,
    params: ScreenerParams = {}
  ): Promise<Response> {
    const minLiquidity = params.minLiquidity ?? MIN_AVG_DAILY_LIQUIDITY
    const search = params.search?.trim().toUpperCase()

    await this.syncFundamentals.ensureFresh()

    const [records, assets, wishlist] = await Promise.all([
      this.fundamentalsRepository.listAll(),
      this.assetRepository.list({
        userId,
        type: CategoryType.VARIABLE_BR,
        status: 'ACTIVE'
      }),
      this.wishlistRepository.list({ userId, type: CategoryType.VARIABLE_BR })
    ])

    const owned = new Set(assets.map(({ asset }) => asset.ticker.toUpperCase()))
    const watched = new Set(
      wishlist.map(({ wishlist }) => wishlist.ticker.toUpperCase())
    )

    const items = records
      .filter((record) => (record.avgDailyLiquidity ?? 0) >= minLiquidity)
      .filter(
        (record) =>
          !search ||
          record.ticker.includes(search) ||
          record.companyName?.toUpperCase().includes(search)
      )
      .map(
        (record): ScreenerItem => ({
          ...toStockAnalysis(record),
          inPortfolio: owned.has(record.ticker),
          inWishlist: watched.has(record.ticker)
        })
      )
      .filter((item) => item.screening.passed >= (params.minPassed ?? 0))
      .sort(compareScreenerItems)

    const fetchedAt = records.reduce<Date | null>(
      (latest, record) =>
        !latest || record.fetchedAt > latest ? record.fetchedAt : latest,
      null
    )

    return right({ fetchedAt, minLiquidity, items })
  }
}

function compareScreenerItems(a: ScreenerItem, b: ScreenerItem): number {
  if (a.screening.passed !== b.screening.passed) {
    return b.screening.passed - a.screening.passed
  }

  const dyA = dividendYieldOf(a)
  const dyB = dividendYieldOf(b)

  if (dyA === null || dyB === null) {
    return dyA === null ? (dyB === null ? 0 : 1) : -1
  }

  return dyB - dyA
}

function dividendYieldOf(item: ScreenerItem): number | null {
  return (
    item.screening.indicators.find(
      (indicator) => indicator.key === 'dividendYield'
    )?.value ?? null
  )
}
