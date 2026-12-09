import type {
  ProfitGrowthUpdate,
  StockFundamentalsRecord,
  StockFundamentalsRepository
} from '@/modules/fundamentals/domain/stock-fundamentals.repository'

export class InMemoryStockFundamentalsRepository
  implements StockFundamentalsRepository
{
  public items: StockFundamentalsRecord[] = []

  async replaceAll(records: StockFundamentalsRecord[]): Promise<void> {
    this.items = records.map((record) => ({ ...record }))
  }

  async updateProfitGrowth(
    tickers: string[],
    data: ProfitGrowthUpdate
  ): Promise<void> {
    this.items = this.items.map((item) =>
      tickers.includes(item.ticker) ? { ...item, ...data } : item
    )
  }

  async findByTickers(tickers: string[]): Promise<StockFundamentalsRecord[]> {
    return this.items.filter((item) => tickers.includes(item.ticker))
  }

  async listAll(): Promise<StockFundamentalsRecord[]> {
    return [...this.items]
  }

  async latestFetchedAt(): Promise<Date | null> {
    return this.items.reduce<Date | null>(
      (latest, item) =>
        !latest || item.fetchedAt > latest ? item.fetchedAt : latest,
      null
    )
  }
}
