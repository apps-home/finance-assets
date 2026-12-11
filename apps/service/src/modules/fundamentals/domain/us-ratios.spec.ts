import { describe, expect, it } from 'vitest'

import {
  US_FINANCIAL_SERIES,
  type UsFinancials,
  type UsSeriesName
} from '@/core/http/external/fundamentals/us-financials.gateway'

import { calcUsRatios, currenciesOf } from './us-ratios'

const NOW = new Date('2026-12-10T12:00:00Z')

function seriesOf(
  values: Partial<Record<UsSeriesName, number>>,
  currency = 'USD',
  date = '2026-09-30'
): UsFinancials['series'] {
  return Object.fromEntries(
    US_FINANCIAL_SERIES.map((name) => {
      const amount = values[name]

      return [name, amount === undefined ? [] : [{ date, amount, currency }]]
    })
  ) as UsFinancials['series']
}

const BASE = {
  trailingNetIncome: 100,
  trailingOperatingRevenue: 400,
  trailingEBIT: 125,
  quarterlyStockholdersEquity: 500,
  quarterlyTotalDebt: 300,
  quarterlyCashAndCashEquivalents: 50,
  trailingCashDividendsPaid: -20,
  trailingNetCommonStockIssuance: -30
}

describe('calcUsRatios', () => {
  it('calculates the ratios and turns cash outflows into a positive return', () => {
    const result = calcUsRatios(seriesOf(BASE), new Map(), NOW)

    expect(result).toMatchObject({
      returnOnEquity: 20,
      netMargin: 25,
      netDebtToEbit: 2,
      dividendsPaid: 20,
      shareholderReturn: 50,
      netIncomeYear: null
    })
  })

  it('keeps a net issuance negative', () => {
    const series = seriesOf({
      ...BASE,
      trailingCashDividendsPaid: undefined,
      trailingNetCommonStockIssuance: 40
    })

    expect(calcUsRatios(series, new Map(), NOW).shareholderReturn).toBe(-40)
  })

  it('converts money to dollars and leaves the ratios unchanged', () => {
    const series = seriesOf(BASE, 'TWD')
    const result = calcUsRatios(series, new Map([['TWD', 0.5]]), NOW)

    expect(currenciesOf(series)).toEqual(['TWD'])
    expect(result).toMatchObject({
      reportCurrency: 'TWD',
      netIncome: 50,
      equity: 250,
      returnOnEquity: 20
    })
  })

  it('drops the money values without an exchange rate', () => {
    const result = calcUsRatios(seriesOf(BASE, 'DKK'), new Map(), NOW)

    expect(result.netIncome).toBeNull()
    expect(result.shareholderReturn).toBeNull()
    expect(result.netMargin).toBe(25)
  })

  it('has no return on equity with negative equity', () => {
    const series = seriesOf({ ...BASE, quarterlyStockholdersEquity: -80 })
    const result = calcUsRatios(series, new Map(), NOW)

    expect(result.returnOnEquity).toBeNull()
    expect(result.equity).toBe(-80)
  })

  it('has no debt ratio without EBIT (banks)', () => {
    const series = seriesOf({ ...BASE, trailingEBIT: undefined })

    expect(calcUsRatios(series, new Map(), NOW).netDebtToEbit).toBeNull()
  })

  it('falls back to the last fiscal year and says which one', () => {
    const series = seriesOf(
      { annualNetIncome: 100, annualOperatingRevenue: 500 },
      'USD',
      '2025-12-31'
    )
    const result = calcUsRatios(series, new Map(), NOW)

    expect(result).toMatchObject({ netMargin: 20, netIncomeYear: 2025 })
  })

  it('ignores data that is too old', () => {
    const series = seriesOf(BASE, 'USD', '2022-12-31')

    expect(calcUsRatios(series, new Map(), NOW).netIncome).toBeNull()
  })
})
