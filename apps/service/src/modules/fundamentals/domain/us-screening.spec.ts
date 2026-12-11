import { describe, expect, it } from 'vitest'

import { buildUsComplementaryIndicators, screenUsStock } from './us-screening'
import type { UsStockFundamentalsRecord } from './us-stock-fundamentals.repository'
import { normalizeUsTicker, US_TICKER_PATTERN } from './us-ticker'

function record(
  data: Partial<UsStockFundamentalsRecord> = {}
): UsStockFundamentalsRecord {
  return {
    ticker: 'AAA',
    companyName: 'AAA Inc.',
    sector: 'Technology',
    country: 'United States',
    isEtf: false,
    price: 10,
    marketCap: 2_000,
    quoteFetchedAt: new Date(),
    earningsUpdatedAt: new Date(),
    reportCurrency: 'USD',
    netIncome: 100,
    dividendsPaid: 20,
    shareholderReturn: 50,
    freeCashFlow: 90,
    equity: 500,
    netIncomeYear: null,
    shareholderReturnYear: null,
    netDebtToEbitYear: null,
    returnOnEquity: 20,
    netMargin: 25,
    netDebtToEbit: 2,
    returnOnInvestedCapital: 18,
    profitCagr: 10,
    profitCagrYears: 3,
    earningsYear: 2025,
    payoutRatio: 20,
    cashConversion: 90,
    profitConcentration: 28,
    profitConcentrationQuarter: '2T26',
    ...data
  }
}

const indicator = (data: Partial<UsStockFundamentalsRecord>, key: string) =>
  screenUsStock(record(data)).indicators.find((item) => item.key === key)

describe('screenUsStock', () => {
  it('approves a stock that passes the six filters', () => {
    const result = screenUsStock(record())

    expect(result).toMatchObject({
      passed: 6,
      total: 6,
      verdict: 'APPROVED',
      liquidityOk: null
    })
  })

  it.each([
    ['priceEarnings', { marketCap: 2_500 }, { marketCap: 2_501 }],
    ['returnOnEquity', { returnOnEquity: 15 }, { returnOnEquity: 14.99 }],
    ['netMargin', { netMargin: 10 }, { netMargin: 9.99 }],
    ['netDebtToEbit', { netDebtToEbit: 2.99 }, { netDebtToEbit: 3 }],
    ['profitCagr', { profitCagr: 5 }, { profitCagr: 4.99 }],
    ['shareholderYield', { shareholderReturn: 40 }, { shareholderReturn: 39 }]
  ] as const)('applies the limit of %s', (key, passing, failing) => {
    expect(indicator(passing, key)?.status).toBe('PASS')
    expect(indicator(failing, key)?.status).toBe('FAIL')
  })

  it('fails a negative P/E', () => {
    expect(indicator({ netIncome: -100 }, 'priceEarnings')?.status).toBe('FAIL')
  })

  it('marks as missing what depends on a market cap it does not have', () => {
    const result = screenUsStock(record({ marketCap: null }))

    expect(result.evaluated).toBe(4)
  })

  it('warns instead of failing the ROE with negative equity', () => {
    const roe = indicator(
      { equity: -80, returnOnEquity: null },
      'returnOnEquity'
    )

    expect(roe?.status).toBe('MISSING')
    expect(roe?.warning).toContain('negativo')
  })

  it('warns when the return is larger than the free cash flow', () => {
    expect(
      indicator({ shareholderReturn: 100 }, 'shareholderYield')?.warning
    ).toContain('caixa livre')
  })

  it('warns about the real estate sector', () => {
    expect(
      indicator({ sector: 'Real Estate' }, 'priceEarnings')?.warning
    ).toContain('REITs')
  })

  it('hides the free cash flow of banks', () => {
    const complementary = buildUsComplementaryIndicators(
      record({ sector: 'Finance', netDebtToEbit: null })
    )
    const values = Object.fromEntries(
      complementary.map((item) => [item.key, item.value])
    )

    expect(values.freeCashFlowYield).toBeNull()
    expect(values.cashConversion).toBeNull()
    expect(values.dividendYield).toBe(1)
  })
})

describe('US ticker', () => {
  it('accepts the share class and normalizes it with a dot', () => {
    expect(US_TICKER_PATTERN.test('brk-b')).toBe(true)
    expect(US_TICKER_PATTERN.test('PETR4')).toBe(false)
    expect(normalizeUsTicker(' brk-b ')).toBe('BRK.B')
  })
})
