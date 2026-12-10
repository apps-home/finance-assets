import type { FiiFundamentalsRecord } from '@/modules/fundamentals/domain/fii-fundamentals.repository'

/** FII de tijolo que passa nos 6 filtros */
export function makeFiiFundamentals(
  override: Partial<FiiFundamentalsRecord> = {}
): FiiFundamentalsRecord {
  return {
    ticker: 'HGLG11',
    companyName: 'PÁTRIA LOG',
    segment: 'Multicategoria',
    price: 141.77,
    ffoYield: 8.08,
    dividendYield: 9.48,
    priceToBook: 0.86,
    marketCap: 6_577_910_000,
    avgDailyLiquidity: 16_194_800,
    propertyCount: 36,
    capRate: 10.47,
    vacancy: 2.45,
    fetchedAt: new Date('2026-12-08T23:00:00Z'),
    ...override
  }
}

/** FII de papel que passa nos 4 filtros */
export function makePaperFii(
  override: Partial<FiiFundamentalsRecord> = {}
): FiiFundamentalsRecord {
  return makeFiiFundamentals({
    ticker: 'KNIP11',
    companyName: 'KINEA INDICES DE PRECOS',
    ffoYield: 13.9,
    dividendYield: 12.07,
    priceToBook: 0.91,
    propertyCount: 0,
    capRate: null,
    vacancy: 0,
    ...override
  })
}
