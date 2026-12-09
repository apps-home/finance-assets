import type { MarketFundamentalsData } from '@/core/http/external/fundamentals/fundamentals-data.gateway'

export interface StockFundamentalsRecord extends MarketFundamentalsData {
  fetchedAt: Date
  /** CAGR do lucro em %, no período de `profitCagrYears` anos */
  profitCagr: number | null
  profitCagrYears: number | null
  /** Última busca do lucro anual (`null` = nunca buscado) */
  profitCagrUpdatedAt: Date | null
}

export interface ProfitGrowthUpdate {
  profitCagr: number | null
  profitCagrYears: number | null
  profitCagrUpdatedAt: Date
}

export abstract class StockFundamentalsRepository {
  /** Grava o snapshot inteiro (tickers fora dele são removidos) */
  abstract replaceAll(records: StockFundamentalsRecord[]): Promise<void>
  abstract updateProfitGrowth(
    tickers: string[],
    data: ProfitGrowthUpdate
  ): Promise<void>
  abstract findByTickers(tickers: string[]): Promise<StockFundamentalsRecord[]>
  abstract listAll(): Promise<StockFundamentalsRecord[]>
  abstract latestFetchedAt(): Promise<Date | null>
}
