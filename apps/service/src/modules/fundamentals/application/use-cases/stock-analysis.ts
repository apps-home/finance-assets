import { type StockScreening, screenStock } from '../../domain/screen-stock'
import type { StockFundamentalsRecord } from '../../domain/stock-fundamentals.repository'

export interface StockAnalysis {
  ticker: string
  companyName: string | null
  price: number | null
  fetchedAt: Date
  screening: StockScreening
}

export function toStockAnalysis(
  record: StockFundamentalsRecord
): StockAnalysis {
  return {
    ticker: record.ticker,
    companyName: record.companyName,
    price: record.price,
    fetchedAt: record.fetchedAt,
    screening: screenStock(record)
  }
}
