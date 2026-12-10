import {
  buildComplementaryIndicators,
  type ComplementaryIndicator
} from '../../domain/complementary-indicators'
import { type StockScreening, screenStock } from '../../domain/screen-stock'
import type { StockFundamentalsRecord } from '../../domain/stock-fundamentals.repository'

export interface StockAnalysis {
  ticker: string
  companyName: string | null
  price: number | null
  fetchedAt: Date
  screening: StockScreening
  /** Informações além dos 6 filtros, fora da nota */
  complementary: ComplementaryIndicator[]
}

export function toStockAnalysis(
  record: StockFundamentalsRecord
): StockAnalysis {
  return {
    ticker: record.ticker,
    companyName: record.companyName,
    price: record.price,
    fetchedAt: record.fetchedAt,
    screening: screenStock(record),
    complementary: buildComplementaryIndicators(record)
  }
}
