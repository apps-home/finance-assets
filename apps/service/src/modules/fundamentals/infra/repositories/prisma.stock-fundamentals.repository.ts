import type { FinanceAssets } from '@lib/finance-assets-db'
import { Inject, Injectable } from '@nestjs/common'

import {
  type ProfitGrowthUpdate,
  type StockFundamentalsRecord,
  StockFundamentalsRepository
} from '../../domain/stock-fundamentals.repository'

type StockFundamentalsRow = Awaited<
  ReturnType<FinanceAssets['stockFundamentals']['findMany']>
>[number]

@Injectable()
export class PrismaStockFundamentalsRepository
  implements StockFundamentalsRepository
{
  constructor(@Inject('prismaFinanceAssets') private prisma: FinanceAssets) {}

  async replaceAll(records: StockFundamentalsRecord[]): Promise<void> {
    // Snapshot completo da bolsa (~1.000 linhas): trocar tudo numa transação é
    // mais simples e rápido que um upsert por ticker, e não há FK apontando
    // para a tabela. O CAGR do lucro já vem mesclado pelo use case.
    await this.prisma.$transaction([
      this.prisma.stockFundamentals.deleteMany({}),
      this.prisma.stockFundamentals.createMany({ data: records })
    ])
  }

  async updateProfitGrowth(
    tickers: string[],
    data: ProfitGrowthUpdate
  ): Promise<void> {
    if (tickers.length === 0) {
      return
    }

    await this.prisma.stockFundamentals.updateMany({
      where: { ticker: { in: tickers } },
      data
    })
  }

  async findByTickers(tickers: string[]): Promise<StockFundamentalsRecord[]> {
    if (tickers.length === 0) {
      return []
    }

    const rows = await this.prisma.stockFundamentals.findMany({
      where: { ticker: { in: tickers } }
    })

    return rows.map(toRecord)
  }

  async listAll(): Promise<StockFundamentalsRecord[]> {
    const rows = await this.prisma.stockFundamentals.findMany()

    return rows.map(toRecord)
  }

  async latestFetchedAt(): Promise<Date | null> {
    const row = await this.prisma.stockFundamentals.findFirst({
      orderBy: { fetchedAt: 'desc' },
      select: { fetchedAt: true }
    })

    return row?.fetchedAt ?? null
  }
}

function toRecord(row: StockFundamentalsRow): StockFundamentalsRecord {
  return {
    ticker: row.ticker,
    companyName: row.companyName,
    price: toNumber(row.price),
    dividendYield: toNumber(row.dividendYield),
    priceEarnings: toNumber(row.priceEarnings),
    returnOnEquity: toNumber(row.returnOnEquity),
    netMargin: toNumber(row.netMargin),
    netDebtToEbit: toNumber(row.netDebtToEbit),
    avgDailyLiquidity: toNumber(row.avgDailyLiquidity),
    fetchedAt: row.fetchedAt,
    profitCagr: toNumber(row.profitCagr),
    profitCagrYears: row.profitCagrYears,
    profitCagrUpdatedAt: row.profitCagrUpdatedAt
  }
}

function toNumber(value: { toString(): string } | null): number | null {
  return value === null ? null : Number(value)
}
