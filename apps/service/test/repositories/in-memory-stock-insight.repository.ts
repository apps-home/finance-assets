import { randomUUID } from 'node:crypto'

import type {
  CreateStockInsight,
  FinishStockInsight,
  StockInsightRecord,
  StockInsightRepository
} from '@/modules/fundamentals/domain/stock-insight.repository'

export class InMemoryStockInsightRepository implements StockInsightRepository {
  public items: StockInsightRecord[] = []

  async create(data: CreateStockInsight): Promise<StockInsightRecord> {
    const record: StockInsightRecord = {
      id: randomUUID(),
      status: 'PENDING',
      runId: null,
      result: null,
      error: null,
      completedAt: null,
      expiresAt: null,
      ...data
    }

    this.items.push(record)

    return { ...record }
  }

  async findById(id: string): Promise<StockInsightRecord | null> {
    const item = this.items.find((record) => record.id === id)

    return item ? { ...item } : null
  }

  async findLatestByTicker(ticker: string): Promise<StockInsightRecord | null> {
    return this.latest((record) => record.ticker === ticker)
  }

  async findValidDoneByTicker(
    ticker: string,
    now: Date
  ): Promise<StockInsightRecord | null> {
    return this.latest(
      (record) =>
        record.ticker === ticker &&
        record.status === 'DONE' &&
        record.expiresAt !== null &&
        record.expiresAt > now
    )
  }

  async findPendingByTicker(
    ticker: string
  ): Promise<StockInsightRecord | null> {
    return this.latest(
      (record) => record.ticker === ticker && record.status === 'PENDING'
    )
  }

  async countRequestedSince(userId: string, since: Date): Promise<number> {
    return this.items.filter(
      (record) =>
        record.requestedByUserId === userId && record.requestedAt >= since
    ).length
  }

  async setRunId(id: string, runId: string): Promise<void> {
    const item = this.items.find((record) => record.id === id)

    if (item?.status === 'PENDING') {
      item.runId = runId
    }
  }

  async finish(id: string, data: FinishStockInsight): Promise<boolean> {
    const item = this.items.find((record) => record.id === id)

    if (item?.status !== 'PENDING') {
      return false
    }

    if (data.status === 'DONE') {
      Object.assign(item, {
        status: 'DONE',
        result: data.result,
        error: null,
        completedAt: data.completedAt,
        expiresAt: data.expiresAt
      })
    } else {
      Object.assign(item, {
        status: 'FAILED',
        error: data.error,
        completedAt: data.completedAt
      })
    }

    return true
  }

  private latest(
    predicate: (record: StockInsightRecord) => boolean
  ): StockInsightRecord | null {
    const found = this.items
      .filter(predicate)
      .sort((a, b) => b.requestedAt.getTime() - a.requestedAt.getTime())[0]

    return found ? { ...found } : null
  }
}
