import { Injectable } from '@nestjs/common'

import { type Either, right } from '@/core/utils/Either'
import { AssetRepository } from '@/modules/assets/asset/domain/asset.repository'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import { WishlistRepository } from '@/modules/assets/wishlist/domain/wishlist.repository'

import { FiiFundamentalsRepository } from '../../domain/fii-fundamentals.repository'
import type { FiiKind } from '../../domain/fii-kind'
import { MIN_FII_DAILY_LIQUIDITY } from '../../domain/fii-screening'
import { type FiiAnalysis, toFiiAnalysis } from './fii-analysis'
import { SyncFiiFundamentalsUseCase } from './sync-fii-fundamentals'
import {
  latestFetchedAt,
  listTrackedItems,
  type PortfolioAnalysisSource
} from './tracked-items'

export interface FiiScreenerParams {
  search?: string
  kind?: FiiKind
  /**
   * Máximo de filtros não aprovados (reprovados ou sem dado). Serve para tijolo
   * (6 filtros) e papel (4), que uma nota mínima não compararia direito.
   */
  maxMissed?: number
  /** Liquidez média diária mínima em R$ (padrão: 1 mi) */
  minLiquidity?: number
}

export interface FiiScreenerItem extends FiiAnalysis {
  inPortfolio: boolean
  inWishlist: boolean
}

export interface FiiScreener {
  fetchedAt: Date | null
  minLiquidity: number
  items: FiiScreenerItem[]
}

type Response = Either<never, FiiScreener>

/**
 * Ranking dos FIIs com liquidez mínima, pela proporção de filtros aprovados. No
 * empate, vêm antes os com menos avisos (um DY muito alto costuma indicar risco)
 * e depois os de maior dividend yield.
 */
@Injectable()
export class GetFiiScreenerUseCase {
  constructor(
    private readonly fiiRepository: FiiFundamentalsRepository,
    private readonly assetRepository: AssetRepository,
    private readonly wishlistRepository: WishlistRepository,
    private readonly syncFiiFundamentals: SyncFiiFundamentalsUseCase
  ) {}

  async execute(
    userId: string,
    params: FiiScreenerParams = {}
  ): Promise<Response> {
    const minLiquidity = params.minLiquidity ?? MIN_FII_DAILY_LIQUIDITY
    const maxMissed = params.maxMissed ?? Number.POSITIVE_INFINITY
    const search = params.search?.trim().toUpperCase()

    await this.syncFiiFundamentals.ensureFresh()

    const [records, tracked] = await Promise.all([
      this.fiiRepository.listAll(),
      listTrackedItems(
        this.assetRepository,
        this.wishlistRepository,
        userId,
        CategoryType.FII
      )
    ])

    const tickersFrom = (source: PortfolioAnalysisSource) =>
      new Set(
        tracked
          .filter((item) => item.source === source)
          .map((item) => item.ticker)
      )
    const owned = tickersFrom('ASSET')
    const watched = tickersFrom('WISHLIST')

    const items = records
      .filter((record) => (record.avgDailyLiquidity ?? 0) >= minLiquidity)
      .filter(
        (record) =>
          !search ||
          record.ticker.includes(search) ||
          record.companyName?.toUpperCase().includes(search)
      )
      .sort((a, b) => (b.dividendYield ?? -1) - (a.dividendYield ?? -1))
      .map(
        (record): FiiScreenerItem => ({
          ...toFiiAnalysis(record),
          inPortfolio: owned.has(record.ticker),
          inWishlist: watched.has(record.ticker)
        })
      )
      .filter(
        ({ kind, screening }) =>
          (!params.kind || kind === params.kind) &&
          screening.total - screening.passed <= maxMissed
      )
      // Ordenação estável: o último empate mantém o maior DY primeiro
      .sort(
        (a, b) =>
          passRateOf(b) - passRateOf(a) ||
          a.screening.warnings - b.screening.warnings
      )

    return right({ fetchedAt: latestFetchedAt(records), minLiquidity, items })
  }
}

function passRateOf({ screening }: FiiScreenerItem): number {
  return screening.passed / screening.total
}
