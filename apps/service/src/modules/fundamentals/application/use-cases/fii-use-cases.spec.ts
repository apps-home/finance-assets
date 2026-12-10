import { makeAsset } from '@test/factories/make-asset'
import { makeCategory } from '@test/factories/make-category'
import {
  makeFiiFundamentals,
  makePaperFii
} from '@test/factories/make-fii-fundamentals'
import { makeWishlist } from '@test/factories/make-wishlist'
import { InMemoryAssetRepository } from '@test/repositories/in-memory-asset.repository'
import { InMemoryCategoryRepository } from '@test/repositories/in-memory-category.repository'
import { InMemoryFiiFundamentalsRepository } from '@test/repositories/in-memory-fii-fundamentals.repository'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { MarketFiiData } from '@/core/http/external/fundamentals/fii-data.gateway'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import type {
  WishlistRepository,
  WishlistWithCategory
} from '@/modules/assets/wishlist/domain/wishlist.repository'

import { FiiFundamentalsNotFoundError } from '../errors/fii-fundamentals-not-found.error'
import { GetFiiAnalysisUseCase } from './get-fii-analysis'
import { GetFiiPortfolioAnalysisUseCase } from './get-fii-portfolio-analysis'
import {
  type FiiScreenerParams,
  GetFiiScreenerUseCase
} from './get-fii-screener'
import { SyncFiiFundamentalsUseCase } from './sync-fii-fundamentals'

describe('FII fundamentals use cases', () => {
  let assetRepository: InMemoryAssetRepository
  let repository: InMemoryFiiFundamentalsRepository
  let wishlistItems: WishlistWithCategory[]
  let wishlistRepository: WishlistRepository
  const fetchAll = vi.fn<() => Promise<MarketFiiData[] | null>>()
  let sync: SyncFiiFundamentalsUseCase

  const fiiCategory = makeCategory({
    id: 'fii-1',
    userId: 'user-1',
    type: CategoryType.FII
  })
  const stockCategory = makeCategory({
    id: 'br-1',
    userId: 'user-1',
    type: CategoryType.VARIABLE_BR
  })
  const otherUserCategory = makeCategory({
    id: 'fii-2',
    userId: 'user-2',
    type: CategoryType.FII
  })

  beforeEach(() => {
    const categoryRepository = new InMemoryCategoryRepository()
    categoryRepository.items.push(fiiCategory, stockCategory, otherUserCategory)
    assetRepository = new InMemoryAssetRepository(categoryRepository)
    repository = new InMemoryFiiFundamentalsRepository()

    wishlistItems = []
    wishlistRepository = {
      list: vi.fn(async ({ userId }: { userId: string }) =>
        wishlistItems.filter((item) => item.wishlist.userId === userId)
      )
    } as unknown as WishlistRepository

    const fetchedAt = new Date()
    repository.items.push(
      makeFiiFundamentals({ ticker: 'HGLG11', fetchedAt }),
      makeFiiFundamentals({ ticker: 'CNES11', vacancy: 54, fetchedAt }),
      makePaperFii({ ticker: 'KNIP11', fetchedAt }),
      makePaperFii({ ticker: 'KNCR11', ffoYield: 5, fetchedAt }),
      makePaperFii({ ticker: 'ILIQ11', avgDailyLiquidity: 50_000, fetchedAt })
    )

    fetchAll.mockReset().mockResolvedValue(null)
    sync = new SyncFiiFundamentalsUseCase(repository, { fetchAll })
  })

  describe('GetFiiPortfolioAnalysisUseCase', () => {
    it('should analyse only the active FIIs and the wishlist of the user', async () => {
      assetRepository.items.push(
        makeAsset({ categoryId: 'fii-1', ticker: 'HGLG11' }),
        makeAsset({ categoryId: 'fii-1', ticker: 'OLDD11', isActive: false }),
        makeAsset({ categoryId: 'fii-1', ticker: 'NOPE11' }),
        makeAsset({ categoryId: 'br-1', ticker: 'WEGE3' }),
        makeAsset({ categoryId: 'fii-2', ticker: 'KNCR11' })
      )
      wishlistItems.push({
        wishlist: makeWishlist({
          userId: 'user-1',
          categoryId: 'fii-1',
          ticker: 'KNIP11'
        }),
        category: {
          id: fiiCategory.id,
          name: fiiCategory.name,
          type: fiiCategory.type,
          currency: fiiCategory.currency
        }
      })

      const { value } = await new GetFiiPortfolioAnalysisUseCase(
        assetRepository,
        wishlistRepository,
        repository,
        sync
      ).execute('user-1')

      expect(
        value.items.map((item) => [
          item.source,
          item.ticker,
          item.analysis?.kind ?? null
        ])
      ).toEqual([
        ['ASSET', 'HGLG11', 'BRICK'],
        ['ASSET', 'NOPE11', null],
        ['WISHLIST', 'KNIP11', 'PAPER']
      ])
    })
  })

  describe('GetFiiScreenerUseCase', () => {
    async function tickers(params?: FiiScreenerParams) {
      const { value } = await new GetFiiScreenerUseCase(
        repository,
        assetRepository,
        wishlistRepository,
        sync
      ).execute('user-1', params)

      return value.items.map((item) => item.ticker)
    }

    it('should rank by the share of passed filters and then by yield', async () => {
      // 4/4 e 6/6 empatam (KNIP11 tem o maior DY); 5/6 vem antes de 3/4
      expect(await tickers()).toEqual(['KNIP11', 'HGLG11', 'CNES11', 'KNCR11'])
    })

    it('should rank a fund with warnings after the ones without', async () => {
      repository.items.push(
        makePaperFii({
          ticker: 'RISK11',
          dividendYield: 25,
          ffoYield: 25,
          fetchedAt: new Date()
        })
      )

      expect(await tickers({ maxMissed: 0 })).toEqual([
        'KNIP11',
        'HGLG11',
        'RISK11'
      ])
    })

    it('should filter by kind, missed filters, search and liquidity', async () => {
      expect(await tickers({ kind: 'BRICK' })).toEqual(['HGLG11', 'CNES11'])
      expect(await tickers({ maxMissed: 0 })).toEqual(['KNIP11', 'HGLG11'])
      expect(await tickers({ search: 'kncr' })).toEqual(['KNCR11'])
      expect(await tickers({ minLiquidity: 0 })).toContain('ILIQ11')
    })
  })

  describe('GetFiiAnalysisUseCase', () => {
    it('should find the ticker in any case', async () => {
      const result = await new GetFiiAnalysisUseCase(repository, sync).execute(
        'hglg11'
      )

      expect(result.isRight()).toBe(true)
      expect(result.value).toMatchObject({ ticker: 'HGLG11', kind: 'BRICK' })
    })

    it('should return an error for an unknown ticker', async () => {
      const result = await new GetFiiAnalysisUseCase(repository, sync).execute(
        'NOPE11'
      )

      expect(result.value).toBeInstanceOf(FiiFundamentalsNotFoundError)
    })
  })

  describe('SyncFiiFundamentalsUseCase', () => {
    it('should replace the snapshot', async () => {
      const { fetchedAt: _, ...data } = makeFiiFundamentals({
        ticker: 'NOVO11'
      })
      const now = new Date('2026-12-10T23:00:00Z')
      fetchAll.mockResolvedValue([data])

      expect(await sync.execute(now)).toBe(true)
      expect(repository.items).toEqual([{ ...data, fetchedAt: now }])
    })

    it('should keep the snapshot when the provider fails', async () => {
      expect(await sync.execute()).toBe(false)
      expect(repository.items).toHaveLength(5)
    })

    it('should sync a stale snapshot once per cooldown', async () => {
      const later = Date.now() + 25 * 60 * 60 * 1000

      await sync.ensureFresh()
      expect(fetchAll).not.toHaveBeenCalled()

      await sync.ensureFresh(later)
      await sync.ensureFresh(later + 60_000)
      expect(fetchAll).toHaveBeenCalledTimes(1)
    })
  })
})
