import type { FinanceAssets } from '@lib/finance-assets-db'
import { Inject, Injectable } from '@nestjs/common'

import {
  type CreateStockInsight,
  type FinishStockInsight,
  type StockInsightRecord,
  StockInsightRepository
} from '../../domain/stock-insight.repository'
import type { StockInsightResult } from '../../domain/stock-insight-result'

type StockInsightRow = Awaited<
  ReturnType<FinanceAssets['stockInsight']['findMany']>
>[number]

@Injectable()
export class PrismaStockInsightRepository implements StockInsightRepository {
  constructor(@Inject('prismaFinanceAssets') private prisma: FinanceAssets) {}

  async create(data: CreateStockInsight): Promise<StockInsightRecord> {
    const row = await this.prisma.stockInsight.create({
      data: { ...data, status: 'PENDING' }
    })

    return toRecord(row)
  }

  async findById(id: string): Promise<StockInsightRecord | null> {
    const row = await this.prisma.stockInsight.findUnique({ where: { id } })

    return row ? toRecord(row) : null
  }

  async findLatestByTicker(ticker: string): Promise<StockInsightRecord | null> {
    const row = await this.prisma.stockInsight.findFirst({
      where: { ticker },
      orderBy: { requestedAt: 'desc' }
    })

    return row ? toRecord(row) : null
  }

  async findValidDoneByTicker(
    ticker: string,
    now: Date
  ): Promise<StockInsightRecord | null> {
    const row = await this.prisma.stockInsight.findFirst({
      where: { ticker, status: 'DONE', expiresAt: { gt: now } },
      orderBy: { requestedAt: 'desc' }
    })

    return row ? toRecord(row) : null
  }

  async findPendingByTicker(
    ticker: string
  ): Promise<StockInsightRecord | null> {
    const row = await this.prisma.stockInsight.findFirst({
      where: { ticker, status: 'PENDING' },
      orderBy: { requestedAt: 'desc' }
    })

    return row ? toRecord(row) : null
  }

  async countRequestedSince(userId: string, since: Date): Promise<number> {
    return this.prisma.stockInsight.count({
      where: { requestedByUserId: userId, requestedAt: { gte: since } }
    })
  }

  async setRunId(id: string, runId: string): Promise<void> {
    await this.prisma.stockInsight.updateMany({
      where: { id, status: 'PENDING' },
      data: { runId }
    })
  }

  async finish(id: string, data: FinishStockInsight): Promise<boolean> {
    // Condicional ao estado: só quem tira do PENDING conclui (e avisa)
    const { count } = await this.prisma.stockInsight.updateMany({
      where: { id, status: 'PENDING' },
      data:
        data.status === 'DONE'
          ? {
              status: 'DONE',
              result: data.result,
              error: null,
              completedAt: data.completedAt,
              expiresAt: data.expiresAt
            }
          : {
              status: 'FAILED',
              error: data.error,
              completedAt: data.completedAt
            }
    })

    return count > 0
  }
}

function toRecord(row: StockInsightRow): StockInsightRecord {
  return {
    id: row.id,
    ticker: row.ticker,
    status: row.status,
    runId: row.runId,
    // Gravado só depois de validado pelo schema
    result: (row.result as StockInsightResult | null) ?? null,
    error: row.error,
    requestedByUserId: row.requestedByUserId,
    fundamentalsFetchedAt: row.fundamentalsFetchedAt,
    requestedAt: row.requestedAt,
    completedAt: row.completedAt,
    expiresAt: row.expiresAt
  }
}
