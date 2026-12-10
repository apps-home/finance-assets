import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { parseFundamentusHtml } from './fundamentus-fundamentals.provider'

// Recorte real de https://www.fundamentus.com.br/resultado.php (dez/2026)
const HTML = readFileSync(
  join(__dirname, '../../../../../test/fixtures/fundamentus-resultado.html'),
  'utf-8'
)

function stock(ticker: string) {
  return parseFundamentusHtml(HTML).find((item) => item.ticker === ticker)
}

describe('parseFundamentusHtml', () => {
  it('should read every row of the table', () => {
    expect(parseFundamentusHtml(HTML)).toHaveLength(6)
  })

  it('should map the columns and the Brazilian number format', () => {
    expect(stock('PETR4')).toMatchObject({
      ticker: 'PETR4',
      companyName: 'PETROBRAS',
      price: 40.59,
      dividendYield: 8.98,
      priceEarnings: 3.73,
      returnOnEquity: 27.82,
      netMargin: 23.85,
      netDebtToEbit: 1.14,
      avgDailyLiquidity: 2_535_350_000
    })
  })

  it('should read the complementary columns', () => {
    const wege = stock('WEGE3')

    for (const key of [
      'priceToBook',
      'evToEbitda',
      'returnOnInvestedCapital',
      'currentRatio',
      'revenueGrowth'
    ] as const) {
      expect(wege?.[key], key).toBeGreaterThan(0)
    }

    expect(stock('MGLU3')?.priceToBook).toBe(0.61)
    expect(stock('BBAS3')).toMatchObject({
      evToEbitda: null,
      returnOnInvestedCapital: null,
      currentRatio: null
    })
  })

  it('should keep the stocks when a complementary column disappears', () => {
    const rows = parseFundamentusHtml(HTML.replace('>ROIC<', '>Outro<'))

    expect(rows).toHaveLength(6)
    expect(rows.find((item) => item.ticker === 'WEGE3')).toMatchObject({
      returnOnInvestedCapital: null,
      returnOnEquity: expect.any(Number)
    })
  })

  it('should derive a negative net debt for a company with net cash', () => {
    expect(stock('WEGE3')?.netDebtToEbit).toBe(-0.31)
  })

  it('should treat the zeros of a bank as missing data', () => {
    expect(stock('BBAS3')).toMatchObject({
      netMargin: null,
      netDebtToEbit: null,
      returnOnEquity: 6.99,
      dividendYield: 3.54
    })
  })

  it('should keep negative values and a real zero dividend yield', () => {
    expect(stock('MGLU3')).toMatchObject({
      priceEarnings: -1001.85,
      netMargin: -0.02
    })
    expect(stock('IVTT3')).toMatchObject({
      price: null,
      priceEarnings: null,
      dividendYield: 0,
      avgDailyLiquidity: 0
    })
  })

  it('should return an empty list for an unexpected page', () => {
    expect(parseFundamentusHtml('<html>Just a moment...</html>')).toEqual([])
    expect(
      parseFundamentusHtml('<table id="resultado"><th>Outro</th></table>')
    ).toEqual([])
  })
})
