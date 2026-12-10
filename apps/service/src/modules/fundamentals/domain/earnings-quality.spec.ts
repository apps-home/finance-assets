import { describe, expect, it } from 'vitest'

import type { ProfitHistory } from '@/core/http/external/fundamentals/profit-history.gateway'

import { calcEarningsQuality } from './earnings-quality'

/** Valores reais da TOTVS no Yahoo (dez/2026), em R$ milhões */
const TOTVS: ProfitHistory = {
  annualNetIncome: [
    { year: 2024, netIncome: 717.51 },
    { year: 2025, netIncome: 891.74 }
  ],
  annualFreeCashFlow: [
    { year: 2024, amount: 798.69 },
    { year: 2025, amount: 945.55 }
  ],
  annualDividendsPaid: [{ year: 2025, amount: 357.78 }],
  quarterlyNetIncome: [
    { date: '2025-06-30', netIncome: 188.72 },
    { date: '2025-12-31', netIncome: 265.07 },
    { date: '2026-03-31', netIncome: 228.83 },
    { date: '2026-06-30', netIncome: 688.52 },
    { date: '2026-09-30', netIncome: 237.87 }
  ]
}

describe('calcEarningsQuality', () => {
  it('should calculate the ratios of the latest year and the best quarter', () => {
    expect(calcEarningsQuality(TOTVS)).toEqual({
      earningsYear: 2025,
      payoutRatio: 40.12,
      cashConversion: 106.03,
      profitConcentration: 48.48,
      profitConcentrationQuarter: '2T26'
    })
  })

  it('should not mix years or trust a zero dividend', () => {
    const result = calcEarningsQuality({
      ...TOTVS,
      // Só há caixa de outro ano, e o zero do Yahoo é falta de dado
      annualFreeCashFlow: [{ year: 2021, amount: 500 }],
      annualDividendsPaid: [{ year: 2025, amount: 0 }]
    })

    expect(result).toMatchObject({
      earningsYear: null,
      payoutRatio: null,
      cashConversion: null
    })
  })

  it('should skip the ratios over a loss or an insignificant profit', () => {
    for (const netIncome of [-100, 0, 1]) {
      expect(
        calcEarningsQuality({
          ...TOTVS,
          annualNetIncome: [{ year: 2025, netIncome }]
        })
      ).toMatchObject({ payoutRatio: null, cashConversion: null })
    }
  })

  it('should keep a negative free cash flow', () => {
    expect(
      calcEarningsQuality({
        ...TOTVS,
        annualNetIncome: [{ year: 2025, netIncome: 1000 }],
        annualFreeCashFlow: [{ year: 2025, amount: -50 }]
      }).cashConversion
    ).toBe(-5)
  })

  it('should require 4 consecutive quarters with a total profit', () => {
    const concentration = (
      quarterlyNetIncome: ProfitHistory['quarterlyNetIncome']
    ) =>
      calcEarningsQuality({ ...TOTVS, quarterlyNetIncome }).profitConcentration

    // Falta o 4T25 no meio
    expect(
      concentration([
        { date: '2025-09-30', netIncome: 10 },
        { date: '2026-03-31', netIncome: 10 },
        { date: '2026-06-30', netIncome: 10 },
        { date: '2026-09-30', netIncome: 10 }
      ])
    ).toBeNull()
    expect(concentration(TOTVS.quarterlyNetIncome.slice(-3))).toBeNull()
    expect(
      concentration(
        TOTVS.quarterlyNetIncome.map((item) => ({ ...item, netIncome: -1 }))
      )
    ).toBeNull()
  })
})
