import type { Screening } from '../../domain/screen-stock'
import {
  buildUsComplementaryIndicators,
  screenUsStock,
  type UsComplementaryIndicator,
  type UsIndicator
} from '../../domain/us-screening'
import type { UsStockFundamentalsRecord } from '../../domain/us-stock-fundamentals.repository'

export interface UsStockAnalysis {
  ticker: string
  companyName: string | null
  price: number | null
  fetchedAt: Date
  /** ETF não tem lucro nem balanço: os filtros não se aplicam */
  isEtf: boolean
  screening: Screening<UsIndicator>
  complementary: UsComplementaryIndicator[]
}

export function toUsStockAnalysis(
  record: UsStockFundamentalsRecord
): UsStockAnalysis {
  return {
    ticker: record.ticker,
    companyName: record.companyName,
    price: record.price,
    fetchedAt: record.quoteFetchedAt ?? record.earningsUpdatedAt,
    isEtf: record.isEtf,
    screening: screenUsStock(record),
    complementary: buildUsComplementaryIndicators(record)
  }
}
