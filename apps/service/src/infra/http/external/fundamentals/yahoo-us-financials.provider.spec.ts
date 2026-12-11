import { describe, expect, it } from 'vitest'

import { parseYahooUsFinancials } from './yahoo-us-financials.provider'

describe('parseYahooUsFinancials', () => {
  it('sorts each series by date and keeps the currency', () => {
    const series = parseYahooUsFinancials({
      timeseries: {
        result: [
          {
            annualNetIncome: [
              {
                asOfDate: '2025-12-31',
                currencyCode: 'TWD',
                reportedValue: { raw: 1_697_604_000_000 }
              },
              null,
              {
                asOfDate: '2024-12-31',
                currencyCode: 'TWD',
                reportedValue: { raw: 1_158_380_200_000 }
              }
            ]
          }
        ]
      }
    })

    expect(series.annualNetIncome.map((point) => point.date)).toEqual([
      '2024-12-31',
      '2025-12-31'
    ])
    expect(series.annualNetIncome[0].currency).toBe('TWD')
  })

  it('returns empty series when there is no data (ETF)', () => {
    const series = parseYahooUsFinancials({
      timeseries: { result: [{ meta: { type: ['trailingNetIncome'] } }] }
    })

    expect(Object.values(series).every((points) => !points.length)).toBe(true)
  })
})
