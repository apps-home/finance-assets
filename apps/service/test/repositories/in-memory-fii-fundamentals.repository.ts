import type {
  FiiFundamentalsRecord,
  FiiFundamentalsRepository
} from '@/modules/fundamentals/domain/fii-fundamentals.repository'

export class InMemoryFiiFundamentalsRepository
  implements FiiFundamentalsRepository
{
  public items: FiiFundamentalsRecord[] = []

  async replaceAll(records: FiiFundamentalsRecord[]): Promise<void> {
    this.items = records.map((record) => ({ ...record }))
  }

  async findByTickers(tickers: string[]): Promise<FiiFundamentalsRecord[]> {
    return this.items.filter((item) => tickers.includes(item.ticker))
  }

  async listAll(): Promise<FiiFundamentalsRecord[]> {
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
