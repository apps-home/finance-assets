import type { MarketFundamentalsData } from '@/core/http/external/fundamentals/fundamentals-data.gateway'

import type { EarningsQuality } from './earnings-quality'

/** Calculado dos resultados anuais e trimestrais, numa busca à parte */
export interface StockEarnings extends EarningsQuality {
  /** CAGR do lucro em %, no período de `profitCagrYears` anos */
  profitCagr: number | null
  profitCagrYears: number | null
  /** Última busca dos resultados (`null` = nunca buscados) */
  profitCagrUpdatedAt: Date | null
}

export interface StockFundamentalsRecord
  extends MarketFundamentalsData,
    StockEarnings {
  fetchedAt: Date
}

export abstract class StockFundamentalsRepository {
  /** Grava o snapshot inteiro (tickers fora dele são removidos) */
  abstract replaceAll(records: StockFundamentalsRecord[]): Promise<void>
  abstract updateEarnings(tickers: string[], data: StockEarnings): Promise<void>
  abstract findByTickers(tickers: string[]): Promise<StockFundamentalsRecord[]>
  abstract listAll(): Promise<StockFundamentalsRecord[]>
  abstract latestFetchedAt(): Promise<Date | null>
}
