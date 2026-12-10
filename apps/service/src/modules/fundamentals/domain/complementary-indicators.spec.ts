import { makeStockFundamentals } from '@test/factories/make-stock-fundamentals'
import { describe, expect, it } from 'vitest'

import {
  buildComplementaryIndicators,
  type ComplementaryIndicatorKey
} from './complementary-indicators'
import { screenStock } from './screen-stock'
import type { StockFundamentalsRecord } from './stock-fundamentals.repository'

function indicator(
  key: ComplementaryIndicatorKey,
  override: Partial<StockFundamentalsRecord> = {}
) {
  const item = buildComplementaryIndicators(
    makeStockFundamentals({ ticker: 'TOTS3', ...override })
  ).find((item) => item.key === key)

  if (!item) throw new Error(`Missing ${key}`)

  return item
}

describe('buildComplementaryIndicators', () => {
  it('should describe healthy values without warnings', () => {
    const items = buildComplementaryIndicators(
      makeStockFundamentals({ ticker: 'TOTS3' })
    )

    expect(items).toHaveLength(8)
    expect(items.every((item) => item.warning === null)).toBe(true)
    expect(indicator('payoutRatio')).toMatchObject({
      value: 45,
      note: 'em 2025'
    })
  })

  it('should warn about a profit concentrated in one quarter', () => {
    expect(
      indicator('profitConcentration', {
        profitConcentration: 48.48,
        profitConcentrationQuarter: '2T26'
      })
    ).toMatchObject({
      note: '2T26',
      warning: expect.stringContaining('O 2T26 concentrou 48%')
    })
    expect(
      indicator('profitConcentration', { profitConcentration: 44.9 }).warning
    ).toBeNull()
    expect(
      indicator('profitConcentration', {
        profitConcentration: 130,
        profitConcentrationQuarter: '2T26'
      }).warning
    ).toMatch(/Sem o 2T26.*prejuízo/)
  })

  it('should warn about payout, cash, short term debt and negative equity', () => {
    expect(indicator('payoutRatio', { payoutRatio: 110 }).warning).toMatch(
      /não se sustentar/
    )
    expect(indicator('payoutRatio', { payoutRatio: 100 }).warning).toBeNull()
    expect(indicator('cashConversion', { cashConversion: 20 }).warning).toMatch(
      /caixa livre/
    )
    expect(indicator('currentRatio', { currentRatio: 0.8 }).warning).toMatch(
      /curto prazo/
    )
    expect(indicator('priceToBook', { priceToBook: -2 }).warning).toMatch(
      /negativo/
    )
  })

  it('should not compare the cash flow of a bank with its profit', () => {
    expect(
      indicator('cashConversion', {
        netMargin: null,
        evToEbitda: null,
        cashConversion: 900
      })
    ).toMatchObject({ value: null, note: null, warning: null })
  })

  it('should never change the score of the 6 filters', () => {
    const good = makeStockFundamentals({ ticker: 'TOTS3' })
    const bad = makeStockFundamentals({
      ticker: 'TOTS3',
      priceToBook: -2,
      currentRatio: 0.1,
      payoutRatio: 300,
      cashConversion: -80,
      profitConcentration: 90
    })

    expect(screenStock(bad)).toEqual(screenStock(good))
  })
})
