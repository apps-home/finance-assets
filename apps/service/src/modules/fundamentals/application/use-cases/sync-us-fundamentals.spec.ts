import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'

import {
  US_FINANCIAL_SERIES,
  type UsFinancials,
  type UsFinancialsGateway
} from '@/core/http/external/fundamentals/us-financials.gateway'
import type { UsQuotesGateway } from '@/core/http/external/fundamentals/us-quotes.gateway'

import type { UsStockFundamentalsRecord } from '../../domain/us-stock-fundamentals.repository'
import { SyncUsFundamentalsUseCase } from './sync-us-fundamentals'

const NOW = new Date('2026-12-10T12:00:00Z')
const DAY = 24 * 60 * 60 * 1000

function financials(netIncome?: number, isEtf = false): UsFinancials {
  return {
    isEtf,
    series: Object.fromEntries(
      US_FINANCIAL_SERIES.map((name) => [
        name,
        name === 'trailingNetIncome' && netIncome !== undefined
          ? [{ date: '2026-09-30', amount: netIncome, currency: 'USD' }]
          : []
      ])
    ) as UsFinancials['series']
  }
}

describe('SyncUsFundamentalsUseCase', () => {
  let stored: Map<string, UsStockFundamentalsRecord>
  let quotes: { fetchAll: Mock<UsQuotesGateway['fetchAll']> }
  let provider: {
    fetchFinancials: Mock<UsFinancialsGateway['fetchFinancials']>
    fetchUsdRate: Mock<UsFinancialsGateway['fetchUsdRate']>
  }
  let useCase: SyncUsFundamentalsUseCase

  const run = (tickers: string[], now = NOW) =>
    useCase.execute(tickers, { now, delayMs: 0 })

  beforeEach(() => {
    stored = new Map()
    quotes = {
      fetchAll: vi.fn().mockResolvedValue([
        {
          ticker: 'AAA',
          companyName: 'AAA Inc.',
          price: 10,
          marketCap: 2_000,
          country: 'United States',
          sector: 'Technology'
        }
      ])
    }
    provider = {
      fetchFinancials: vi.fn().mockResolvedValue(financials(100)),
      fetchUsdRate: vi.fn()
    }
    useCase = new SyncUsFundamentalsUseCase(
      {
        findByTickers: async (tickers) =>
          tickers.flatMap((ticker) => stored.get(ticker) ?? []),
        save: async (record) => {
          stored.set(record.ticker, record)
        }
      },
      quotes,
      provider
    )
  })

  it('stores the balance sheet and the market cap', async () => {
    await run(['AAA'])

    expect(stored.get('AAA')).toMatchObject({
      netIncome: 100,
      marketCap: 2_000,
      companyName: 'AAA Inc.'
    })
  })

  it('does not call the providers again while the data is fresh', async () => {
    await run(['AAA'])
    await run(['AAA'])

    expect(provider.fetchFinancials).toHaveBeenCalledTimes(1)
    expect(quotes.fetchAll).toHaveBeenCalledTimes(1)
  })

  it('refreshes the price daily and the balance sheet weekly', async () => {
    await run(['AAA'])
    await run(['AAA'], new Date(NOW.getTime() + 2 * DAY))

    expect(provider.fetchFinancials).toHaveBeenCalledTimes(1)
    expect(quotes.fetchAll).toHaveBeenCalledTimes(2)

    await run(['AAA'], new Date(NOW.getTime() + 8 * DAY))

    expect(provider.fetchFinancials).toHaveBeenCalledTimes(2)
  })

  it('keeps the previous data when the providers fail', async () => {
    await run(['AAA'])

    provider.fetchFinancials.mockResolvedValue(null)
    quotes.fetchAll.mockResolvedValue(null)
    await run(['AAA'], new Date(NOW.getTime() + 8 * DAY))

    expect(stored.get('AAA')).toMatchObject({
      netIncome: 100,
      marketCap: 2_000
    })
  })

  it('does not store an unknown ticker', async () => {
    provider.fetchFinancials.mockResolvedValue(financials())

    await run(['ZZZ'])

    expect(stored.size).toBe(0)
  })

  it('stores an ETF so it is not asked again', async () => {
    provider.fetchFinancials.mockResolvedValue(financials(undefined, true))

    await run(['VOO'])

    expect(stored.get('VOO')).toMatchObject({ isEtf: true, marketCap: null })
  })
})
