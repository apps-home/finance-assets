import { describe, expect, it } from 'vitest'

import { parseYahooProfitHistory } from './yahoo-profit-history.provider'

describe('parseYahooProfitHistory', () => {
  it('should read each series in chronological order', () => {
    // Valores reais de WEGE3.SA (dez/2026), com a ordem trocada
    const result = parseYahooProfitHistory({
      timeseries: {
        result: [
          {
            quarterlyNetIncome: [
              { asOfDate: '2026-09-30', reportedValue: { raw: 1.67e9 } },
              { asOfDate: '2026-06-30', reportedValue: { raw: 1.56e9 } }
            ]
          },
          {
            annualCashDividendsPaid: [
              { asOfDate: '2025-12-31', reportedValue: { raw: -5.38e9 } }
            ]
          },
          {
            annualNetIncome: [
              { asOfDate: '2025-12-31', reportedValue: { raw: 6.376219e9 } },
              { asOfDate: '2022-12-31', reportedValue: { raw: 4.208084e9 } },
              null,
              { asOfDate: '2023-12-31', reportedValue: {} }
            ]
          },
          {
            annualFreeCashFlow: [
              { asOfDate: '2025-12-31', reportedValue: { raw: 3.76e9 } }
            ]
          }
        ]
      }
    })

    expect(result).toEqual({
      annualNetIncome: [
        { year: 2022, netIncome: 4.208084e9 },
        { year: 2025, netIncome: 6.376219e9 }
      ],
      annualFreeCashFlow: [{ year: 2025, amount: 3.76e9 }],
      annualDividendsPaid: [{ year: 2025, amount: 5.38e9 }],
      quarterlyNetIncome: [
        { date: '2026-06-30', netIncome: 1.56e9 },
        { date: '2026-09-30', netIncome: 1.67e9 }
      ]
    })
  })

  it('should return empty lists without data', () => {
    const empty = {
      annualNetIncome: [],
      annualFreeCashFlow: [],
      annualDividendsPaid: [],
      quarterlyNetIncome: []
    }

    expect(parseYahooProfitHistory({ timeseries: { result: [] } })).toEqual(
      empty
    )
    expect(parseYahooProfitHistory({})).toEqual(empty)
  })
})
