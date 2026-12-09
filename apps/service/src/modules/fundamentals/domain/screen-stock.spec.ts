import { describe, expect, it } from 'vitest'

import { screenStock } from './screen-stock'

const GOOD = {
  dividendYield: 8,
  priceEarnings: 7,
  returnOnEquity: 18,
  netMargin: 15,
  netDebtToEbit: 1.2,
  profitCagr: 9,
  profitCagrYears: 3,
  avgDailyLiquidity: 10_000_000
}

function statusOf(
  override: Partial<typeof GOOD>,
  key: keyof Omit<typeof GOOD, 'avgDailyLiquidity' | 'profitCagrYears'>
) {
  return screenStock({ ...GOOD, ...override }).indicators.find(
    (item) => item.key === key
  )?.status
}

describe('screenStock', () => {
  it('should approve a stock that passes every filter', () => {
    const result = screenStock(GOOD)

    expect(result.passed).toBe(6)
    expect(result.evaluated).toBe(6)
    expect(result.verdict).toBe('APPROVED')
    expect(result.liquidityOk).toBe(true)
  })

  it('should require a dividend yield above 6%', () => {
    expect(statusOf({ dividendYield: 6 }, 'dividendYield')).toBe('FAIL')
    expect(statusOf({ dividendYield: 6.01 }, 'dividendYield')).toBe('PASS')
  })

  it('should accept a P/L between 3 and 15, inclusive', () => {
    expect(statusOf({ priceEarnings: 3 }, 'priceEarnings')).toBe('PASS')
    expect(statusOf({ priceEarnings: 15 }, 'priceEarnings')).toBe('PASS')
    expect(statusOf({ priceEarnings: 2.9 }, 'priceEarnings')).toBe('FAIL')
    expect(statusOf({ priceEarnings: 15.1 }, 'priceEarnings')).toBe('FAIL')
    expect(statusOf({ priceEarnings: -4 }, 'priceEarnings')).toBe('FAIL')
  })

  it('should apply the ROE, margin, debt and growth limits', () => {
    expect(statusOf({ returnOnEquity: 12 }, 'returnOnEquity')).toBe('PASS')
    expect(statusOf({ returnOnEquity: 11.9 }, 'returnOnEquity')).toBe('FAIL')
    expect(statusOf({ netMargin: 10 }, 'netMargin')).toBe('PASS')
    expect(statusOf({ netMargin: 9.9 }, 'netMargin')).toBe('FAIL')
    expect(statusOf({ netDebtToEbit: 3 }, 'netDebtToEbit')).toBe('FAIL')
    expect(statusOf({ netDebtToEbit: -0.5 }, 'netDebtToEbit')).toBe('PASS')
    expect(statusOf({ profitCagr: 0 }, 'profitCagr')).toBe('FAIL')
    expect(statusOf({ profitCagr: 0.1 }, 'profitCagr')).toBe('PASS')
  })

  it('should describe the period of the profit growth', () => {
    const cagr = screenStock(GOOD).indicators.find(
      (item) => item.key === 'profitCagr'
    )

    expect(cagr?.note).toBe('em 3 anos')
  })

  it('should warn about an unusually high dividend yield or profit growth', () => {
    const result = screenStock({
      ...GOOD,
      dividendYield: 41.38,
      profitCagr: 790.84
    })
    const warning = (key: string) =>
      result.indicators.find((item) => item.key === key)?.warning

    expect(result.passed).toBe(6)
    expect(result.warnings).toBe(2)
    expect(warning('dividendYield')).toMatch(/extraordinários/)
    expect(warning('profitCagr')).toMatch(/base de lucro/)
  })

  it('should not warn at the limits', () => {
    const result = screenStock({ ...GOOD, dividendYield: 20, profitCagr: 100 })

    expect(result.warnings).toBe(0)
    expect(result.indicators.every((item) => item.warning === null)).toBe(true)
  })

  it('should keep missing indicators apart from failures', () => {
    // Banco: sem margem líquida nem dívida/EBIT
    const result = screenStock({
      ...GOOD,
      netMargin: null,
      netDebtToEbit: null
    })

    expect(result.passed).toBe(4)
    expect(result.evaluated).toBe(4)
    expect(result.verdict).toBe('PARTIAL')
    expect(
      result.indicators.filter((item) => item.status === 'MISSING')
    ).toHaveLength(2)
  })

  it('should reject a stock that passes less than half of the filters', () => {
    const result = screenStock({
      ...GOOD,
      dividendYield: 1,
      priceEarnings: 40,
      returnOnEquity: 5,
      netMargin: 2
    })

    expect(result.passed).toBe(2)
    expect(result.verdict).toBe('REJECTED')
  })

  it('should report no data when every indicator is missing', () => {
    const result = screenStock({
      dividendYield: null,
      priceEarnings: null,
      returnOnEquity: null,
      netMargin: null,
      netDebtToEbit: null,
      profitCagr: null,
      profitCagrYears: null,
      avgDailyLiquidity: null
    })

    expect(result.verdict).toBe('NO_DATA')
    expect(result.liquidityOk).toBeNull()
  })

  it('should flag a liquidity below R$ 2.5 million', () => {
    expect(
      screenStock({ ...GOOD, avgDailyLiquidity: 2_499_999 }).liquidityOk
    ).toBe(false)
    expect(
      screenStock({ ...GOOD, avgDailyLiquidity: 2_500_000 }).liquidityOk
    ).toBe(true)
  })
})
