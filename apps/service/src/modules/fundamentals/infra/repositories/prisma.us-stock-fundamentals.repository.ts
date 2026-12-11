import type { FinanceAssets } from '@lib/finance-assets-db'
import { Inject, Injectable } from '@nestjs/common'

import {
  type UsStockFundamentalsRecord,
  UsStockFundamentalsRepository
} from '../../domain/us-stock-fundamentals.repository'

type Row = Awaited<
  ReturnType<FinanceAssets['usStockFundamentals']['findMany']>
>[number]

@Injectable()
export class PrismaUsStockFundamentalsRepository
  implements UsStockFundamentalsRepository
{
  constructor(@Inject('prismaFinanceAssets') private prisma: FinanceAssets) {}

  async findByTickers(tickers: string[]): Promise<UsStockFundamentalsRecord[]> {
    if (tickers.length === 0) {
      return []
    }

    const rows = await this.prisma.usStockFundamentals.findMany({
      where: { ticker: { in: tickers } }
    })

    return rows.map(toRecord)
  }

  async save(record: UsStockFundamentalsRecord): Promise<void> {
    await this.prisma.usStockFundamentals.upsert({
      where: { ticker: record.ticker },
      create: record,
      update: record
    })
  }
}

function toRecord(row: Row): UsStockFundamentalsRecord {
  return {
    ticker: row.ticker,
    companyName: row.companyName,
    sector: row.sector,
    country: row.country,
    isEtf: row.isEtf,
    price: toNumber(row.price),
    marketCap: toNumber(row.marketCap),
    quoteFetchedAt: row.quoteFetchedAt,
    reportCurrency: row.reportCurrency,
    netIncome: toNumber(row.netIncome),
    dividendsPaid: toNumber(row.dividendsPaid),
    shareholderReturn: toNumber(row.shareholderReturn),
    freeCashFlow: toNumber(row.freeCashFlow),
    equity: toNumber(row.equity),
    netIncomeYear: row.netIncomeYear,
    shareholderReturnYear: row.shareholderReturnYear,
    netDebtToEbitYear: row.netDebtToEbitYear,
    returnOnEquity: toNumber(row.returnOnEquity),
    netMargin: toNumber(row.netMargin),
    netDebtToEbit: toNumber(row.netDebtToEbit),
    returnOnInvestedCapital: toNumber(row.returnOnInvestedCapital),
    profitCagr: toNumber(row.profitCagr),
    profitCagrYears: row.profitCagrYears,
    earningsYear: row.earningsYear,
    payoutRatio: toNumber(row.payoutRatio),
    cashConversion: toNumber(row.cashConversion),
    profitConcentration: toNumber(row.profitConcentration),
    profitConcentrationQuarter: row.profitConcentrationQuarter,
    earningsUpdatedAt: row.earningsUpdatedAt
  }
}

function toNumber(value: { toString(): string } | null): number | null {
  return value === null ? null : Number(value)
}
