import type { UsRatios } from './us-ratios'

export interface UsStockFundamentalsRecord extends UsRatios {
  ticker: string
  companyName: string | null
  sector: string | null
  country: string | null
  isEtf: boolean
  price: number | null
  /** USD */
  marketCap: number | null
  /** `null` enquanto a Nasdaq não respondeu para este ticker */
  quoteFetchedAt: Date | null
  earningsUpdatedAt: Date
}

export abstract class UsStockFundamentalsRepository {
  abstract findByTickers(
    tickers: string[]
  ): Promise<UsStockFundamentalsRecord[]>
  abstract save(record: UsStockFundamentalsRecord): Promise<void>
}
