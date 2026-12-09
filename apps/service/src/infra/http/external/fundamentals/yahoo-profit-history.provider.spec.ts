import { describe, expect, it } from 'vitest'

import { parseYahooAnnualNetIncome } from './yahoo-profit-history.provider'

describe('parseYahooAnnualNetIncome', () => {
  it('should read the annual net income in chronological order', () => {
    // Resposta real de WEGE3.SA (dez/2026), com a ordem trocada
    const result = parseYahooAnnualNetIncome({
      timeseries: {
        result: [
          {
            annualNetIncome: [
              {
                asOfDate: '2025-12-31',
                reportedValue: { raw: 6.376219e9 }
              },
              {
                asOfDate: '2022-12-31',
                reportedValue: { raw: 4.208084e9 }
              },
              null,
              { asOfDate: '2023-12-31', reportedValue: {} }
            ]
          }
        ]
      }
    })

    expect(result).toEqual([
      { year: 2022, netIncome: 4.208084e9 },
      { year: 2025, netIncome: 6.376219e9 }
    ])
  })

  it('should return an empty list without data', () => {
    expect(parseYahooAnnualNetIncome({ timeseries: { result: [] } })).toEqual(
      []
    )
    expect(parseYahooAnnualNetIncome({})).toEqual([])
  })
})
