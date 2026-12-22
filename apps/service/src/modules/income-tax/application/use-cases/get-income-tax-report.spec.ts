import { makeAsset } from '@test/factories/make-asset'
import { makeCategory } from '@test/factories/make-category'
import { makeDividend } from '@test/factories/make-dividend'
import { InMemoryAssetRepository } from '@test/repositories/in-memory-asset.repository'
import { InMemoryCategoryRepository } from '@test/repositories/in-memory-category.repository'
import { InMemoryDividendRepository } from '@test/repositories/in-memory-dividend.repository'
import { InMemoryTaxDeclaredPositionRepository } from '@test/repositories/in-memory-tax-declared-position.repository'
import { InMemoryTransactionRepository } from '@test/repositories/in-memory-transaction.repository'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PayloadError } from '@/core/domain/errors/payload-error'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import type { DividendWithAsset } from '@/modules/dividends/domain/dividend.repository'
import type { FindAllDividendsParams } from '@/modules/dividends/domain/dto/find-all-dividends-params.dto'
import {
  Transaction,
  TransactionType
} from '@/modules/transactions/domain/transaction.entity'

import { TaxDeclaredPosition } from '../../domain/tax-declared-position.entity'
import { TaxIncomeKind } from '../../domain/tax-income'
import { TaxWarning } from '../../domain/tax-position'
import {
  GetIncomeTaxReportUseCase,
  type IncomeTaxReport
} from './get-income-tax-report'

/** O repositório em memória não lista; aqui filtra por usuário e período */
class ListingDividendRepository extends InMemoryDividendRepository {
  async list(params?: FindAllDividendsParams): Promise<DividendWithAsset[]> {
    return this.items
      .filter(
        (dividend) =>
          dividend.userId === params?.userId &&
          (!params.from || dividend.paymentDate >= params.from) &&
          (!params.to || dividend.paymentDate <= params.to)
      )
      .map((dividend) => ({
        dividend,
        asset: { id: dividend.assetId, name: 'Petrobras', ticker: 'PETR4' },
        category: { id: '', name: '', type: 'VARIABLE_BR', currency: 'BRL' }
      })) as DividendWithAsset[]
  }
}

const NOW = new Date('2026-12-22T15:00:00Z')

describe('GetIncomeTaxReportUseCase', () => {
  let assetRepository: InMemoryAssetRepository
  let transactionRepository: InMemoryTransactionRepository
  let dividendRepository: ListingDividendRepository
  let declaredRepository: InMemoryTaxDeclaredPositionRepository
  const getUsdRates = vi.fn()
  let sut: GetIncomeTaxReportUseCase

  beforeEach(() => {
    const categoryRepository = new InMemoryCategoryRepository()
    assetRepository = new InMemoryAssetRepository(categoryRepository)
    transactionRepository = new InMemoryTransactionRepository(
      assetRepository,
      categoryRepository
    )
    dividendRepository = new ListingDividendRepository()
    declaredRepository = new InMemoryTaxDeclaredPositionRepository()
    getUsdRates.mockReset()
    sut = new GetIncomeTaxReportUseCase(
      assetRepository,
      transactionRepository,
      dividendRepository,
      declaredRepository,
      { getUsdRates }
    )

    categoryRepository.items.push(
      makeCategory({
        id: 'br',
        userId: 'user-1',
        type: CategoryType.VARIABLE_BR
      }),
      makeCategory({
        id: 'us',
        userId: 'user-1',
        type: CategoryType.VARIABLE_US,
        currency: 'USD'
      }),
      makeCategory({
        id: 'fixed',
        userId: 'user-1',
        type: CategoryType.FIXED
      }),
      makeCategory({
        id: 'other-user',
        userId: 'user-2',
        type: CategoryType.VARIABLE_BR
      })
    )
  })

  function buy(assetId: string, date: string, props = {}) {
    transactionRepository.items.push(
      Transaction.create({
        assetId,
        userId: 'user-1',
        type: TransactionType.BUY,
        date: new Date(date),
        quantity: 10,
        price: 10,
        ...props
      })
    )
  }

  async function report(year = 2026): Promise<IncomeTaxReport> {
    const result = await sut.execute('user-1', year, NOW)

    if (result.isLeft()) throw result.value

    return result.value
  }

  it('should reject future years', async () => {
    const result = await sut.execute('user-1', 2027, NOW)

    expect(result.value).toBeInstanceOf(PayloadError)
  })

  it('should not ask for the dollar when everything is in reais', async () => {
    assetRepository.items.push(
      makeAsset({ id: 'petr', categoryId: 'br', ticker: 'PETR4' }),
      makeAsset({ id: 'theirs', categoryId: 'other-user', quantity: 1 })
    )
    buy('petr', '2025-02-10')
    buy('petr', '2026-02-10', { price: 20 })

    const result = await report()

    expect(getUsdRates).not.toHaveBeenCalled()
    expect(result.isPartial).toBe(true)
    expect(result.assets.map(({ assetId }) => assetId)).toEqual(['petr'])
    expect(result.totals).toEqual([
      {
        categoryType: CategoryType.VARIABLE_BR,
        previousCost: 100,
        currentCost: 300,
        assetsWithoutCost: 0
      }
    ])
  })

  it('should fetch the rates of each year with dollar operations', async () => {
    getUsdRates.mockImplementation(async (year: number) => [
      { date: new Date(`${year}-02-10`), rate: year === 2025 ? 5 : 6 }
    ])
    assetRepository.items.push(
      makeAsset({ id: 'voo', categoryId: 'us', ticker: 'VOO' })
    )
    buy('voo', '2025-02-10', { exchangeRate: 1 })
    buy('voo', '2026-02-10', { exchangeRate: 1 })

    const result = await report()

    expect(getUsdRates.mock.calls.map(([year]) => year)).toEqual([2025, 2026])
    expect(result.exchangeRateUnavailable).toBe(false)
    expect(result.assets[0]).toMatchObject({
      previous: { quantity: 10, costInBrl: 500 },
      current: { quantity: 20, costInBrl: 1100 }
    })
  })

  it('should still answer when the central bank is down', async () => {
    getUsdRates.mockResolvedValue(null)
    assetRepository.items.push(
      makeAsset({ id: 'voo', categoryId: 'us', ticker: 'VOO' })
    )
    buy('voo', '2026-02-10', { exchangeRate: 5 })

    const result = await report()

    expect(result.exchangeRateUnavailable).toBe(true)
    expect(result.assets[0]).toMatchObject({
      current: { costInBrl: 500 },
      warnings: [TaxWarning.RATE_FALLBACK]
    })
  })

  it('should separate fixed income and inactive assets without operations', async () => {
    assetRepository.items.push(
      makeAsset({ id: 'cdb', categoryId: 'fixed', quantity: 1 }),
      makeAsset({
        id: 'old',
        categoryId: 'br',
        quantity: 5,
        averagePrice: 5,
        isActive: false
      })
    )

    const result = await report()

    expect(result.assets).toEqual([])
    expect(result.fixedIncomeAssets.map((item) => item.assetId)).toEqual([
      'cdb'
    ])
    expect(result.unresolvedAssets.map((item) => item.assetId)).toEqual(['old'])
  })

  it('should use the declared value and flag the same ticker in two brokers', async () => {
    assetRepository.items.push(
      makeAsset({ id: 'a', categoryId: 'br', ticker: 'PETR4', quantity: 20 }),
      makeAsset({ id: 'b', categoryId: 'br', ticker: 'PETR4', quantity: 10 })
    )
    buy('a', '2026-02-10')
    buy('b', '2026-02-10')
    declaredRepository.items.push(
      TaxDeclaredPosition.create({
        userId: 'user-1',
        assetId: 'a',
        year: 2025,
        quantity: 10,
        costInBrl: 80
      })
    )

    const result = await report()
    const item = result.assets.find(({ assetId }) => assetId === 'a')

    expect(item).toMatchObject({
      previous: { quantity: 10, costInBrl: 80 },
      current: { quantity: 20, costInBrl: 180 },
      warnings: [TaxWarning.DUPLICATE_TICKER]
    })
  })

  it('should leave out payments scheduled for after today', async () => {
    for (const day of ['2026-12-22', '2026-12-28']) {
      dividendRepository.items.push(
        makeDividend({
          userId: 'user-1',
          assetId: 'petr',
          amount: 10,
          paymentDate: new Date(day)
        })
      )
    }

    const { income } = await report()

    expect(income.sections).toMatchObject([
      { kind: TaxIncomeKind.DIVIDEND, gross: 10 }
    ])
  })
})
