import { describe, expect, it } from 'vitest'

import { calcProfitCagr } from './profit-cagr'

describe('calcProfitCagr', () => {
  it('should compound the growth between the first and the last year', () => {
    // WEGE3: R$ 4,21 bi (2022) -> R$ 6,38 bi (2025)
    const result = calcProfitCagr([
      { year: 2022, netIncome: 4.208084e9 },
      { year: 2023, netIncome: 5.73167e9 },
      { year: 2024, netIncome: 6.042593e9 },
      { year: 2025, netIncome: 6.376219e9 }
    ])

    expect(result).toEqual({ cagr: 14.86, years: 3 })
  })

  it('should be negative when the profit fell', () => {
    const result = calcProfitCagr([
      { year: 2023, netIncome: 200 },
      { year: 2025, netIncome: 50 }
    ])

    expect(result).toEqual({ cagr: -50, years: 2 })
  })

  it('should use at most 5 years', () => {
    const result = calcProfitCagr([
      { year: 2018, netIncome: 1 },
      { year: 2020, netIncome: 100 },
      { year: 2025, netIncome: 100 }
    ])

    expect(result).toEqual({ cagr: 0, years: 5 })
  })

  it('should ignore the input order', () => {
    const result = calcProfitCagr([
      { year: 2025, netIncome: 121 },
      { year: 2023, netIncome: 100 }
    ])

    expect(result).toEqual({ cagr: 10, years: 2 })
  })

  it('should return null without a meaningful base', () => {
    expect(calcProfitCagr([])).toBeNull()
    expect(calcProfitCagr([{ year: 2025, netIncome: 10 }])).toBeNull()
    expect(
      calcProfitCagr([
        { year: 2023, netIncome: -10 },
        { year: 2025, netIncome: 10 }
      ])
    ).toBeNull()
    expect(
      calcProfitCagr([
        { year: 2023, netIncome: 10 },
        { year: 2025, netIncome: -10 }
      ])
    ).toBeNull()
  })
})
