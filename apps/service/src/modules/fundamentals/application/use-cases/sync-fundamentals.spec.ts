import { makeStockFundamentals } from '@test/factories/make-stock-fundamentals'
import { InMemoryMarketAssetRepository } from '@test/repositories/in-memory-market-asset.repository'
import { InMemoryStockFundamentalsRepository } from '@test/repositories/in-memory-stock-fundamentals.repository'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  FundamentalsDataGateway,
  MarketFundamentalsData
} from '@/core/http/external/fundamentals/fundamentals-data.gateway'
import type {
  ProfitHistory,
  ProfitHistoryGateway
} from '@/core/http/external/fundamentals/profit-history.gateway'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import { MarketAsset } from '@/modules/assets/market-asset/domain/market-asset.entity'

import { SyncFundamentalsUseCase } from './sync-fundamentals'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const NOW = new Date('2026-12-09T12:00:00Z').getTime()

function marketData(
  ticker: string,
  avgDailyLiquidity = 50_000_000
): MarketFundamentalsData {
  return {
    ticker,
    companyName: `Empresa ${ticker}`,
    price: 10,
    dividendYield: 8,
    priceEarnings: 7,
    returnOnEquity: 18,
    netMargin: 15,
    netDebtToEbit: 1,
    avgDailyLiquidity,
    priceToBook: 1.4,
    evToEbitda: 5,
    returnOnInvestedCapital: 16,
    currentRatio: 1.8,
    revenueGrowth: 11
  }
}

const GROWING: ProfitHistory = {
  annualNetIncome: [
    { year: 2023, netIncome: 100 },
    { year: 2025, netIncome: 121 }
  ],
  annualFreeCashFlow: [{ year: 2025, amount: 60.5 }],
  annualDividendsPaid: [{ year: 2025, amount: 36.3 }],
  quarterlyNetIncome: []
}

const EMPTY: ProfitHistory = {
  annualNetIncome: [],
  annualFreeCashFlow: [],
  annualDividendsPaid: [],
  quarterlyNetIncome: []
}

describe('SyncFundamentalsUseCase', () => {
  let repository: InMemoryStockFundamentalsRepository
  let marketAssetRepository: InMemoryMarketAssetRepository
  let fetchAll: ReturnType<typeof vi.fn>
  let fetchProfitHistory: ReturnType<typeof vi.fn>
  let sut: SyncFundamentalsUseCase

  beforeEach(() => {
    repository = new InMemoryStockFundamentalsRepository()
    marketAssetRepository = new InMemoryMarketAssetRepository()
    fetchAll = vi.fn(async () => [marketData('WEGE3'), marketData('ITSA4')])
    fetchProfitHistory = vi.fn(async () => GROWING)
    sut = new SyncFundamentalsUseCase(
      repository,
      { fetchAll } as unknown as FundamentalsDataGateway,
      { fetchProfitHistory } as unknown as ProfitHistoryGateway,
      marketAssetRepository
    )
    sut.requestDelayMs = 0
  })

  describe('execute', () => {
    it('should replace the snapshot with the provider data', async () => {
      repository.items.push(makeStockFundamentals({ ticker: 'OLD3' }))

      const synced = await sut.execute(new Date(NOW))

      expect(synced).toBe(true)
      expect(repository.items.map((item) => item.ticker)).toEqual([
        'WEGE3',
        'ITSA4'
      ])
      expect(repository.items[0].fetchedAt).toEqual(new Date(NOW))
    })

    it('should keep what was calculated from the earnings', async () => {
      const updatedAt = new Date(NOW - DAY)
      repository.items.push(
        makeStockFundamentals({
          ticker: 'WEGE3',
          profitCagr: 14.86,
          profitCagrYears: 3,
          profitCagrUpdatedAt: updatedAt,
          payoutRatio: 40,
          profitConcentrationQuarter: '2T26'
        })
      )

      await sut.execute(new Date(NOW))

      expect(repository.items[0]).toMatchObject({
        ticker: 'WEGE3',
        profitCagr: 14.86,
        profitCagrYears: 3,
        profitCagrUpdatedAt: updatedAt,
        payoutRatio: 40,
        profitConcentrationQuarter: '2T26'
      })
      expect(repository.items[1]).toMatchObject({
        ticker: 'ITSA4',
        profitCagr: null,
        profitCagrUpdatedAt: null,
        payoutRatio: null
      })
    })

    it('should keep the previous snapshot when the provider fails', async () => {
      repository.items.push(makeStockFundamentals({ ticker: 'OLD3' }))
      fetchAll.mockResolvedValue(null)

      const synced = await sut.execute(new Date(NOW))

      expect(synced).toBe(false)
      expect(repository.items.map((item) => item.ticker)).toEqual(['OLD3'])
    })
  })

  describe('syncProfitGrowth', () => {
    function seed(
      ticker: string,
      override: Parameters<typeof makeStockFundamentals>[0] | object = {}
    ) {
      repository.items.push(
        makeStockFundamentals({
          ticker,
          profitCagr: null,
          profitCagrYears: null,
          profitCagrUpdatedAt: null,
          ...override
        })
      )
    }

    it('should calculate the growth of liquid stocks', async () => {
      seed('WEGE3')

      const updated = await sut.syncProfitGrowth(new Date(NOW))

      expect(updated).toBe(1)
      expect(fetchProfitHistory).toHaveBeenCalledWith('WEGE3')
      expect(repository.items[0]).toMatchObject({
        profitCagr: 10,
        profitCagrYears: 2,
        profitCagrUpdatedAt: new Date(NOW),
        earningsYear: 2025,
        payoutRatio: 30,
        cashConversion: 50,
        profitConcentration: null
      })
    })

    it('should query a company once, with its most liquid ticker', async () => {
      seed('PETR3', { avgDailyLiquidity: 10_000_000 })
      seed('PETR4', { avgDailyLiquidity: 900_000_000 })

      await sut.syncProfitGrowth(new Date(NOW))

      expect(fetchProfitHistory).toHaveBeenCalledTimes(1)
      expect(fetchProfitHistory).toHaveBeenCalledWith('PETR4')
      expect(repository.items.map((item) => item.profitCagr)).toEqual([10, 10])
    })

    it('should skip illiquid stocks unless they are in use', async () => {
      seed('ILIQ3', { avgDailyLiquidity: 100_000 })
      seed('MINE3', { avgDailyLiquidity: 100_000 })
      marketAssetRepository.items.push(
        MarketAsset.create({
          ticker: 'MINE3',
          type: CategoryType.VARIABLE_BR,
          name: 'Minha ação'
        })
      )

      await sut.syncProfitGrowth(new Date(NOW))

      expect(fetchProfitHistory).toHaveBeenCalledTimes(1)
      expect(fetchProfitHistory).toHaveBeenCalledWith('MINE3')
    })

    it('should refresh only values older than 7 days', async () => {
      seed('NEWW3', { profitCagrUpdatedAt: new Date(NOW - 6 * DAY) })
      seed('OLDD3', { profitCagrUpdatedAt: new Date(NOW - 8 * DAY) })

      await sut.syncProfitGrowth(new Date(NOW))

      expect(fetchProfitHistory).toHaveBeenCalledTimes(1)
      expect(fetchProfitHistory).toHaveBeenCalledWith('OLDD3')
    })

    it('should mark a company without a meaningful growth', async () => {
      seed('LOSS3')
      fetchProfitHistory.mockResolvedValue(EMPTY)

      await sut.syncProfitGrowth(new Date(NOW))

      expect(repository.items[0]).toMatchObject({
        profitCagr: null,
        profitCagrUpdatedAt: new Date(NOW)
      })
    })

    it('should retry later when the provider fails', async () => {
      seed('WEGE3')
      fetchProfitHistory.mockResolvedValue(null)

      const updated = await sut.syncProfitGrowth(new Date(NOW))

      expect(updated).toBe(0)
      expect(repository.items[0].profitCagrUpdatedAt).toBeNull()
    })
  })

  describe('ensureFresh', () => {
    it('should not fetch when the snapshot is less than 24h old', async () => {
      repository.items.push(
        makeStockFundamentals({
          ticker: 'WEGE3',
          fetchedAt: new Date(NOW - 23 * HOUR)
        })
      )

      await sut.ensureFresh(NOW)

      expect(fetchAll).not.toHaveBeenCalled()
    })

    it('should fetch when the snapshot is empty or stale', async () => {
      await sut.ensureFresh(NOW)

      expect(fetchAll).toHaveBeenCalledTimes(1)
      expect(repository.items).toHaveLength(2)
    })

    it('should wait for the cooldown after a failure', async () => {
      fetchAll.mockResolvedValue(null)

      await sut.ensureFresh(NOW)
      await sut.ensureFresh(NOW + 30 * 60 * 1000)
      expect(fetchAll).toHaveBeenCalledTimes(1)

      await sut.ensureFresh(NOW + HOUR + 1)
      expect(fetchAll).toHaveBeenCalledTimes(2)
    })

    it('should not propagate errors', async () => {
      fetchAll.mockRejectedValue(new Error('boom'))

      await expect(sut.ensureFresh(NOW)).resolves.toBeUndefined()
    })
  })
})
