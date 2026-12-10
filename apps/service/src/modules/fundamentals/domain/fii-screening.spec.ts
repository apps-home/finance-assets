import {
  makeFiiFundamentals,
  makePaperFii
} from '@test/factories/make-fii-fundamentals'
import { describe, expect, it } from 'vitest'

import { classifyFii } from './fii-kind'
import {
  calcIncomeCoverage,
  type FiiIndicatorKey,
  screenFii
} from './fii-screening'

function indicator(
  data: Parameters<typeof screenFii>[0],
  key: FiiIndicatorKey
) {
  return screenFii(data).indicators.find((item) => item.key === key)
}

describe('classifyFii', () => {
  it('should split funds by the rent of their properties', () => {
    expect(classifyFii(makeFiiFundamentals())).toBe('BRICK')
    expect(classifyFii(makePaperFii())).toBe('PAPER')
  })

  it('should not trust the segment of a paper fund (MXRF11)', () => {
    expect(
      classifyFii({ segment: 'Logística', propertyCount: 18, capRate: null })
    ).toBe('PAPER')
  })

  it('should be unknown when a property fund has no property data (RBRL11)', () => {
    expect(
      classifyFii({ segment: 'Logística', propertyCount: 0, capRate: null })
    ).toBe('UNKNOWN')
  })
})

describe('screenFii', () => {
  it('should apply 6 filters to a brick fund', () => {
    expect(screenFii(makeFiiFundamentals())).toMatchObject({
      passed: 6,
      total: 6,
      verdict: 'APPROVED',
      liquidityOk: true
    })
  })

  it('should apply only the 4 common filters to a paper fund', () => {
    const screening = screenFii(makePaperFii())

    expect(screening).toMatchObject({
      passed: 4,
      total: 4,
      verdict: 'APPROVED'
    })
    expect(screening.indicators.map((item) => item.key)).not.toContain(
      'vacancy'
    )
  })

  it('should demand a higher dividend yield from a paper fund', () => {
    const data = { dividendYield: 9, ffoYield: 9 }

    expect(indicator(makeFiiFundamentals(data), 'dividendYield')?.status).toBe(
      'PASS'
    )
    expect(indicator(makePaperFii(data), 'dividendYield')?.status).toBe('FAIL')
  })

  it.each([
    ['dividendYield', { dividendYield: 8 }, 'PASS'],
    ['dividendYield', { dividendYield: 7.99 }, 'FAIL'],
    ['priceToBook', { priceToBook: 1.05 }, 'PASS'],
    ['priceToBook', { priceToBook: 1.06 }, 'FAIL'],
    ['priceToBook', { priceToBook: -0.5 }, 'FAIL'],
    ['incomeCoverage', { ffoYield: 8, dividendYield: 10 }, 'PASS'],
    ['incomeCoverage', { ffoYield: 7.9, dividendYield: 10 }, 'FAIL'],
    ['marketCap', { marketCap: 500_000_000 }, 'PASS'],
    ['marketCap', { marketCap: 499_999_999 }, 'FAIL'],
    ['vacancy', { vacancy: 10 }, 'PASS'],
    ['vacancy', { vacancy: 10.01 }, 'FAIL'],
    ['propertyCount', { propertyCount: 5 }, 'PASS'],
    ['propertyCount', { propertyCount: 4 }, 'FAIL']
  ] as const)('should check the limit of %s with %o', (key, data, status) => {
    expect(indicator(makeFiiFundamentals(data), key)?.status).toBe(status)
  })

  it('should fail a dividend that the recurring income does not cover (TRXF11)', () => {
    expect(
      indicator(
        makeFiiFundamentals({ ffoYield: 7.42, dividendYield: 22.77 }),
        'incomeCoverage'
      )
    ).toMatchObject({ value: 32.59, status: 'FAIL' })
  })

  it('should discard an implausible vacancy of a fund with many properties (XPML11)', () => {
    expect(
      indicator(
        makeFiiFundamentals({ vacancy: 91.8, propertyCount: 19 }),
        'vacancy'
      )
    ).toMatchObject({
      value: null,
      status: 'MISSING',
      note: 'valor inconsistente no Fundamentus'
    })
  })

  it('should keep a high vacancy of a single property', () => {
    expect(
      indicator(
        makeFiiFundamentals({ vacancy: 100, propertyCount: 1 }),
        'vacancy'
      )
    ).toMatchObject({ value: 100, status: 'FAIL' })
  })

  it('should leave the property filters missing when the kind is unknown', () => {
    const screening = screenFii(
      makeFiiFundamentals({
        segment: 'Logística',
        propertyCount: 0,
        capRate: null,
        vacancy: 0
      })
    )

    expect(screening).toMatchObject({ passed: 4, evaluated: 4, total: 6 })
  })

  it('should warn about a very high yield and a deep discount', () => {
    const screening = screenFii(
      makePaperFii({ dividendYield: 28, ffoYield: 31, priceToBook: 0.3 })
    )

    expect(screening).toMatchObject({ passed: 4, warnings: 2 })
  })
})

describe('calcIncomeCoverage', () => {
  it('should be null without one of the yields', () => {
    expect(calcIncomeCoverage(null, 10)).toBeNull()
    expect(calcIncomeCoverage(10, null)).toBeNull()
  })

  it('should keep a negative recurring income', () => {
    expect(calcIncomeCoverage(-5, 10)).toBe(-50)
  })
})
