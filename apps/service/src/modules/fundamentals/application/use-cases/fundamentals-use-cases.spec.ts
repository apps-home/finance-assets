import { makeAsset } from '@test/factories/make-asset'
import { makeCategory } from '@test/factories/make-category'
import { makeStockFundamentals } from '@test/factories/make-stock-fundamentals'
import { makeWishlist } from '@test/factories/make-wishlist'
import { InMemoryAssetRepository } from '@test/repositories/in-memory-asset.repository'
import { InMemoryCategoryRepository } from '@test/repositories/in-memory-category.repository'
import { InMemoryStockFundamentalsRepository } from '@test/repositories/in-memory-stock-fundamentals.repository'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import type {
  WishlistRepository,
  WishlistWithCategory
} from '@/modules/assets/wishlist/domain/wishlist.repository'

import { StockFundamentalsNotFoundError } from '../errors/stock-fundamentals-not-found.error'
import { GetPortfolioAnalysisUseCase } from './get-portfolio-analysis'
import { GetScreenerUseCase } from './get-screener'
import { GetStockAnalysisUseCase } from './get-stock-analysis'
import type { SyncFundamentalsUseCase } from './sync-fundamentals'

describe('fundamentals use cases', () => {
  let categoryRepository: InMemoryCategoryRepository
  let assetRepository: InMemoryAssetRepository
  let fundamentalsRepository: InMemoryStockFundamentalsRepository
  let wishlistItems: WishlistWithCategory[]
  let wishlistRepository: WishlistRepository
  let ensureFresh: ReturnType<typeof vi.fn>
  let syncFundamentals: SyncFundamentalsUseCase

  const brCategory = makeCategory({
    id: 'br-1',
    userId: 'user-1',
    type: CategoryType.VARIABLE_BR
  })
  const usCategory = makeCategory({
    id: 'us-1',
    userId: 'user-1',
    type: CategoryType.VARIABLE_US
  })
  const otherUserCategory = makeCategory({
    id: 'br-2',
    userId: 'user-2',
    type: CategoryType.VARIABLE_BR
  })

  function summary(category: typeof brCategory) {
    return {
      id: category.id,
      name: category.name,
      type: category.type,
      currency: category.currency
    }
  }

  beforeEach(() => {
    categoryRepository = new InMemoryCategoryRepository()
    categoryRepository.items.push(brCategory, usCategory, otherUserCategory)
    assetRepository = new InMemoryAssetRepository(categoryRepository)
    fundamentalsRepository = new InMemoryStockFundamentalsRepository()

    wishlistItems = []
    wishlistRepository = {
      list: vi.fn(async ({ userId }: { userId: string }) =>
        wishlistItems.filter((item) => item.wishlist.userId === userId)
      )
    } as unknown as WishlistRepository

    ensureFresh = vi.fn(async () => {})
    syncFundamentals = { ensureFresh } as unknown as SyncFundamentalsUseCase

    fundamentalsRepository.items.push(
      makeStockFundamentals({ ticker: 'WEGE3', dividendYield: 2 }),
      makeStockFundamentals({ ticker: 'BBAS3', dividendYield: 9 }),
      makeStockFundamentals({ ticker: 'TAEE11', dividendYield: 11 }),
      makeStockFundamentals({ ticker: 'ILIQ3', avgDailyLiquidity: 100_000 })
    )
  })

  describe('GetPortfolioAnalysisUseCase', () => {
    function makeSut() {
      return new GetPortfolioAnalysisUseCase(
        assetRepository,
        wishlistRepository,
        fundamentalsRepository,
        syncFundamentals
      )
    }

    it('should analyse the BR stocks of the portfolio and of the wishlist', async () => {
      assetRepository.items.push(
        makeAsset({ categoryId: 'br-1', ticker: 'WEGE3' }),
        makeAsset({ categoryId: 'br-1', ticker: 'OLD3', isActive: false }),
        makeAsset({ categoryId: 'us-1', ticker: 'AAPL' }),
        makeAsset({ categoryId: 'br-2', ticker: 'BBAS3' })
      )
      wishlistItems.push({
        wishlist: makeWishlist({
          userId: 'user-1',
          categoryId: 'br-1',
          ticker: 'BBAS3'
        }),
        category: summary(brCategory)
      })

      const result = await makeSut().execute('user-1')
      const value = result.value

      expect(value.items.map((item) => [item.source, item.ticker])).toEqual([
        ['ASSET', 'WEGE3'],
        ['WISHLIST', 'BBAS3']
      ])
      expect(value.items[0].analysis?.screening.passed).toBe(5)
      expect(value.items[1].analysis?.screening.verdict).toBe('APPROVED')
      expect(value.fetchedAt).toEqual(new Date('2026-12-08T23:00:00Z'))
      expect(ensureFresh).toHaveBeenCalledTimes(1)
    })

    it('should return the item without analysis when the ticker has no data', async () => {
      assetRepository.items.push(
        makeAsset({ categoryId: 'br-1', ticker: 'NOPE3' })
      )

      const result = await makeSut().execute('user-1')

      expect(result.value.items).toHaveLength(1)
      expect(result.value.items[0].analysis).toBeNull()
    })

    it('should not sync when the user has no BR stocks', async () => {
      const result = await makeSut().execute('user-1')

      expect(result.value).toEqual({ fetchedAt: null, items: [] })
      expect(ensureFresh).not.toHaveBeenCalled()
    })
  })

  describe('GetScreenerUseCase', () => {
    function makeSut() {
      return new GetScreenerUseCase(
        fundamentalsRepository,
        assetRepository,
        wishlistRepository,
        syncFundamentals
      )
    }

    it('should rank liquid stocks by passed filters, then by dividend yield', async () => {
      const result = await makeSut().execute('user-1')

      expect(result.value.items.map((item) => item.ticker)).toEqual([
        'TAEE11',
        'BBAS3',
        'WEGE3'
      ])
    })

    it('should filter by minimum passed filters and by search', async () => {
      const byPassed = await makeSut().execute('user-1', { minPassed: 6 })
      const bySearch = await makeSut().execute('user-1', { search: 'wege' })

      expect(byPassed.value.items.map((item) => item.ticker)).toEqual([
        'TAEE11',
        'BBAS3'
      ])
      expect(bySearch.value.items.map((item) => item.ticker)).toEqual(['WEGE3'])
    })

    it('should accept a custom minimum liquidity', async () => {
      const result = await makeSut().execute('user-1', { minLiquidity: 0 })

      expect(result.value.items).toHaveLength(4)
    })

    it('should flag what the user already owns or watches', async () => {
      assetRepository.items.push(
        makeAsset({ categoryId: 'br-1', ticker: 'WEGE3' }),
        makeAsset({ categoryId: 'br-2', ticker: 'BBAS3' })
      )
      wishlistItems.push({
        wishlist: makeWishlist({
          userId: 'user-1',
          categoryId: 'br-1',
          ticker: 'TAEE11'
        }),
        category: summary(brCategory)
      })

      const result = await makeSut().execute('user-1')
      const flags = Object.fromEntries(
        result.value.items.map((item) => [
          item.ticker,
          [item.inPortfolio, item.inWishlist]
        ])
      )

      expect(flags).toEqual({
        TAEE11: [false, true],
        BBAS3: [false, false],
        WEGE3: [true, false]
      })
    })
  })

  describe('GetStockAnalysisUseCase', () => {
    it('should analyse a ticker in any case', async () => {
      const sut = new GetStockAnalysisUseCase(
        fundamentalsRepository,
        syncFundamentals
      )

      const result = await sut.execute('bbas3')

      expect(result.isRight()).toBe(true)
      expect(result.isRight() && result.value.ticker).toBe('BBAS3')
    })

    it('should return not found for an unknown ticker', async () => {
      const sut = new GetStockAnalysisUseCase(
        fundamentalsRepository,
        syncFundamentals
      )

      const result = await sut.execute('NOPE3')

      expect(result.value).toBeInstanceOf(StockFundamentalsNotFoundError)
    })
  })
})
