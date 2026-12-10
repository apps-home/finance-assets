import type { MarketFiiData } from '@/core/http/external/fundamentals/fii-data.gateway'

export interface FiiFundamentalsRecord extends MarketFiiData {
  fetchedAt: Date
}

export abstract class FiiFundamentalsRepository {
  /** Grava o snapshot inteiro (tickers fora dele são removidos) */
  abstract replaceAll(records: FiiFundamentalsRecord[]): Promise<void>
  abstract findByTickers(tickers: string[]): Promise<FiiFundamentalsRecord[]>
  abstract listAll(): Promise<FiiFundamentalsRecord[]>
  abstract latestFetchedAt(): Promise<Date | null>
}
