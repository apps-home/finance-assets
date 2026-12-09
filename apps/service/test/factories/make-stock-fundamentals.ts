import type { StockFundamentalsRecord } from '@/modules/fundamentals/domain/stock-fundamentals.repository'

/** Ação que passa nos 6 filtros, com liquidez acima do mínimo */
export function makeStockFundamentals(
  override: Partial<StockFundamentalsRecord> &
    Pick<StockFundamentalsRecord, 'ticker'>
): StockFundamentalsRecord {
  return {
    companyName: `Empresa ${override.ticker}`,
    price: 10,
    dividendYield: 8,
    priceEarnings: 7,
    returnOnEquity: 18,
    netMargin: 15,
    netDebtToEbit: 1.2,
    avgDailyLiquidity: 50_000_000,
    fetchedAt: new Date('2026-12-08T23:00:00Z'),
    profitCagr: 9,
    profitCagrYears: 3,
    profitCagrUpdatedAt: new Date('2026-12-08T23:00:00Z'),
    ...override
  }
}
