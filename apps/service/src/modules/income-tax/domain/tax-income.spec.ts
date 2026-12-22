import { makeDividend } from '@test/factories/make-dividend'
import { describe, expect, it } from 'vitest'

import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import {
  type DividendProps,
  DividendSource,
  DividendType
} from '@/modules/dividends/domain/dividend.entity'

import {
  buildTaxIncome,
  getIncomeKind,
  type TaxIncomeEntry,
  TaxIncomeKind
} from './tax-income'

function entry(
  ticker: string,
  paymentDate: string,
  props: Partial<DividendProps> = {},
  type = CategoryType.VARIABLE_BR,
  currency = 'BRL'
): TaxIncomeEntry {
  return {
    dividend: makeDividend({
      userId: 'user-1',
      assetId: ticker,
      amount: 100,
      type: DividendType.DIVIDEND,
      ...props,
      paymentDate: new Date(paymentDate)
    }),
    asset: { id: ticker, name: ticker, ticker },
    category: { id: 'category-1', name: 'Categoria', type, currency }
  }
}

describe('buildTaxIncome', () => {
  it('should send each type of payment to its own section', () => {
    const { VARIABLE_BR, FII, VARIABLE_US, CRYPTO } = CategoryType

    expect(getIncomeKind(DividendType.DIVIDEND, VARIABLE_BR)).toBe(
      TaxIncomeKind.DIVIDEND
    )
    expect(getIncomeKind(DividendType.JCP, VARIABLE_BR)).toBe(TaxIncomeKind.JCP)
    expect(getIncomeKind(DividendType.INCOME, VARIABLE_BR)).toBe(
      TaxIncomeKind.OTHER
    )
    expect(getIncomeKind(DividendType.INCOME, FII)).toBe(
      TaxIncomeKind.FII_INCOME
    )
    expect(getIncomeKind(DividendType.DIVIDEND, VARIABLE_US)).toBe(
      TaxIncomeKind.FOREIGN
    )
    expect(getIncomeKind(DividendType.INCOME, CRYPTO)).toBe(TaxIncomeKind.OTHER)
  })

  it('should total the payments of the year per asset', () => {
    const { sections } = buildTaxIncome(
      [
        entry('PETR4', '2025-12-31', { amount: 999 }),
        entry('PETR4', '2026-01-02', { amount: 10.1 }),
        entry('PETR4', '2026-12-31', {
          amount: 20.2,
          source: DividendSource.SYNC
        }),
        entry('VALE3', '2026-05-10', { amount: 50 })
      ],
      2026,
      () => null
    )

    expect(sections).toHaveLength(1)
    expect(sections[0]).toMatchObject({
      kind: TaxIncomeKind.DIVIDEND,
      suggestedCode: '09',
      gross: 80.3,
      rows: [
        { ticker: 'VALE3', gross: 50, entries: 1, syncedEntries: 0 },
        { ticker: 'PETR4', gross: 30.3, entries: 2, syncedEntries: 1 }
      ]
    })
  })

  it('should show gross, tax and net of JCP and count the ones without tax', () => {
    const { sections } = buildTaxIncome(
      [
        entry('ITUB4', '2026-01-02', {
          type: DividendType.JCP,
          taxAmount: 17.5
        }),
        entry('ITUB4', '2026-02-02', { type: DividendType.JCP })
      ],
      2026,
      () => null
    )

    expect(sections[0]?.rows[0]).toMatchObject({
      gross: 200,
      tax: 17.5,
      net: 182.5,
      missingTaxes: 1
    })
  })

  it('should convert foreign payments by the rate of the payment date', () => {
    const usd = (date: string, props: Partial<DividendProps>) =>
      entry('VOO', date, props, CategoryType.VARIABLE_US, 'USD')
    const { sections } = buildTaxIncome(
      [
        usd('2026-01-02', { taxAmount: 30, exchangeRate: 9 }),
        usd('2026-02-02', { taxAmount: 30, exchangeRate: 4 }),
        usd('2026-03-02', { taxAmount: 30 })
      ],
      2026,
      (date) => (date.getUTCMonth() === 0 ? 5 : null)
    )

    expect(sections[0]?.rows[0]).toMatchObject({
      gross: 900,
      tax: 270,
      net: 630,
      entries: 3,
      fallbackRates: 1,
      missingRates: 1
    })
  })

  it('should warn above R$ 50,000 of the same company in a month, from 2026 on', () => {
    const entries = (year: number) => [
      entry('PETR3', `${year}-05-10`, { amount: 30_000 }),
      entry('PETR4', `${year}-05-20`, { amount: 20_000.01 }),
      entry('PETR4', `${year}-06-20`, { amount: 50_000 }),
      entry('VALE3', `${year}-05-20`, { amount: 40_000 })
    ]

    expect(
      buildTaxIncome(entries(2026), 2026, () => null).highDividendMonths
    ).toEqual([{ company: 'PETR', month: 5, amount: 50_000.01 }])
    expect(
      buildTaxIncome(entries(2025), 2025, () => null).highDividendMonths
    ).toEqual([])
  })

  it('should list December payments whose real date is unknown', () => {
    const exDateOnly = (date: string) => ({
      source: DividendSource.SYNC,
      comDate: new Date(date)
    })
    const { dividendsToCheck } = buildTaxIncome(
      [
        entry('PETR4', '2026-12-20', exDateOnly('2026-12-20')),
        entry('PETR4', '2025-12-20', exDateOnly('2025-12-20')),
        entry('PETR4', '2026-11-20', exDateOnly('2026-11-20')),
        // Data de pagamento conhecida
        entry('PETR4', '2026-12-21', exDateOnly('2026-12-01')),
        entry('PETR4', '2026-12-22', { comDate: new Date('2026-12-22') })
      ],
      2026,
      () => null
    )

    expect(
      dividendsToCheck.map(({ paymentDate }) =>
        paymentDate.toISOString().slice(0, 10)
      )
    ).toEqual(['2025-12-20', '2026-12-20'])
  })
})
