import { describe, expect, it } from 'vitest'

import { parseNasdaqQuotes } from './nasdaq-us-quotes.provider'

describe('parseNasdaqQuotes', () => {
  const data = {
    data: {
      rows: [
        {
          symbol: 'AAPL',
          name: 'Apple Inc. Common Stock',
          lastsale: '$352.50',
          marketCap: '5122594155000.00',
          country: 'United States',
          sector: 'Technology'
        },
        {
          symbol: 'BRK/B',
          name: 'Berkshire Hathaway Inc.',
          lastsale: '$571.48',
          marketCap: '1260862822299.00',
          country: 'United States',
          sector: ''
        },
        {
          symbol: 'TSM',
          name: 'Taiwan Semiconductor Manufacturing Company Ltd.',
          lastsale: '$1,341.20',
          marketCap: '',
          country: 'Taiwan',
          sector: 'Technology'
        }
      ]
    }
  }

  it('reads the price and market cap and shortens the name', () => {
    expect(parseNasdaqQuotes(data)[0]).toEqual({
      ticker: 'AAPL',
      companyName: 'Apple Inc.',
      price: 352.5,
      marketCap: 5_122_594_155_000,
      country: 'United States',
      sector: 'Technology'
    })
  })

  it('writes the share class with a dot', () => {
    expect(parseNasdaqQuotes(data)[1]).toMatchObject({
      ticker: 'BRK.B',
      sector: null
    })
  })

  it('uses null for a missing market cap', () => {
    expect(parseNasdaqQuotes(data)[2]).toMatchObject({
      price: 1341.2,
      marketCap: null
    })
  })

  it('returns nothing for an unexpected response', () => {
    expect(parseNasdaqQuotes({})).toEqual([])
  })
})
