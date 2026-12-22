import { describe, expect, it } from 'vitest'

import type { TaxAssetItem, TaxIncomeRow, TaxIncomeSection } from '../api/types'
import {
  formatQuantityInput,
  getDefaultTaxYear,
  getForeignIncomeByAsset,
  getIncomeNotes,
  getTaxYears,
  needsEditing,
  parseQuantityInput,
  toCopyAmount,
  toQuantityInput
} from '.'

const row: TaxIncomeRow = {
  assetId: 'asset',
  name: 'Apple',
  ticker: 'AAPL',
  currency: 'USD',
  gross: 100,
  tax: 30,
  net: 70,
  entries: 1,
  syncedEntries: 0,
  missingTaxes: 0,
  missingRates: 0,
  fallbackRates: 0
}

function section(
  kind: TaxIncomeSection['kind'],
  overrides: Partial<TaxIncomeRow> = {}
): TaxIncomeSection {
  return {
    kind,
    suggestedCode: null,
    gross: 100,
    tax: 30,
    net: 70,
    rows: [{ ...row, ...overrides }]
  }
}

describe('income tax utils', () => {
  it('opens on last year until May and on the current year after that', () => {
    expect(getDefaultTaxYear(new Date(2027, 4, 31))).toBe(2026)
    expect(getDefaultTaxYear(new Date(2027, 5, 1))).toBe(2027)
  })

  it('lists the last five years', () => {
    expect(getTaxYears(new Date(2026, 11, 1))).toEqual([
      2026, 2025, 2024, 2023, 2022
    ])
  })

  it('keeps an unchanged foreign asset in the list when it paid dividends', () => {
    const item = { assetId: 'asset', status: 'UNCHANGED' } as TaxAssetItem

    expect(
      needsEditing(item, getForeignIncomeByAsset([section('FOREIGN')]))
    ).toBe(true)
    expect(
      needsEditing(item, getForeignIncomeByAsset([section('DIVIDEND')]))
    ).toBe(false)
  })

  it('warns that synced dividends may be JCP', () => {
    expect(
      getIncomeNotes(section('DIVIDEND', { syncedEntries: 2 }))[0]
    ).toMatch(/^2 lançamentos .*JCP/)
    expect(getIncomeNotes(section('DIVIDEND'))).toEqual([])
  })

  it('formats the amount to paste without the thousands separator', () => {
    expect(toCopyAmount(1234.5)).toBe('1234,50')
  })

  it('turns a typed dot into a decimal comma', () => {
    expect(formatQuantityInput('0.5')).toBe('0,5')
    expect(formatQuantityInput('1,2,3a')).toBe('1,23')
    expect(parseQuantityInput('0,5')).toBe(0.5)
    expect(parseQuantityInput('')).toBeNull()
    expect(parseQuantityInput(',')).toBeNull()
  })

  it('writes small crypto quantities without scientific notation', () => {
    expect(toQuantityInput(0.00000012)).toBe('0,00000012')
    expect(toQuantityInput(1500)).toBe('1500')
  })
})
