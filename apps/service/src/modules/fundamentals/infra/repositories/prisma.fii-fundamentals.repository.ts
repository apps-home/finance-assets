import type { FinanceAssets } from '@lib/finance-assets-db'
import { Inject, Injectable } from '@nestjs/common'

import {
  type FiiFundamentalsRecord,
  FiiFundamentalsRepository
} from '../../domain/fii-fundamentals.repository'

type FiiFundamentalsRow = Awaited<
  ReturnType<FinanceAssets['fiiFundamentals']['findMany']>
>[number]

@Injectable()
export class PrismaFiiFundamentalsRepository
  implements FiiFundamentalsRepository
{
  constructor(@Inject('prismaFinanceAssets') private prisma: FinanceAssets) {}

  async replaceAll(records: FiiFundamentalsRecord[]): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.fiiFundamentals.deleteMany({}),
      this.prisma.fiiFundamentals.createMany({ data: records })
    ])
  }

  async findByTickers(tickers: string[]): Promise<FiiFundamentalsRecord[]> {
    if (tickers.length === 0) {
      return []
    }

    const rows = await this.prisma.fiiFundamentals.findMany({
      where: { ticker: { in: tickers } }
    })

    return rows.map(toRecord)
  }

  async listAll(): Promise<FiiFundamentalsRecord[]> {
    const rows = await this.prisma.fiiFundamentals.findMany()

    return rows.map(toRecord)
  }

  async latestFetchedAt(): Promise<Date | null> {
    const row = await this.prisma.fiiFundamentals.findFirst({
      orderBy: { fetchedAt: 'desc' },
      select: { fetchedAt: true }
    })

    return row?.fetchedAt ?? null
  }
}

function toRecord(row: FiiFundamentalsRow): FiiFundamentalsRecord {
  return {
    ticker: row.ticker,
    companyName: row.companyName,
    segment: row.segment,
    price: toNumber(row.price),
    ffoYield: toNumber(row.ffoYield),
    dividendYield: toNumber(row.dividendYield),
    priceToBook: toNumber(row.priceToBook),
    marketCap: toNumber(row.marketCap),
    avgDailyLiquidity: toNumber(row.avgDailyLiquidity),
    propertyCount: row.propertyCount,
    capRate: toNumber(row.capRate),
    vacancy: toNumber(row.vacancy),
    fetchedAt: row.fetchedAt
  }
}

function toNumber(value: { toString(): string } | null): number | null {
  return value === null ? null : Number(value)
}
