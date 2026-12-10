import { HttpService } from '@nestjs/axios'
import { Injectable, Logger } from '@nestjs/common'
import { firstValueFrom } from 'rxjs'

import {
  type AnnualAmount,
  type ProfitHistory,
  ProfitHistoryGateway
} from '@/core/http/external/fundamentals/profit-history.gateway'

const SERIES = [
  'annualNetIncome',
  'annualFreeCashFlow',
  'annualCashDividendsPaid',
  'quarterlyNetIncome'
] as const

type SeriesName = (typeof SERIES)[number]

type YahooSeries = Array<{
  asOfDate?: string
  reportedValue?: { raw?: number }
} | null>

/** Cada item de `result` traz uma das séries pedidas, em qualquer ordem */
interface YahooTimeseriesResponse {
  timeseries?: {
    result?: Array<Partial<Record<SeriesName, YahooSeries>>> | null
  }
}

/** 2010-01-01: o Yahoo devolve só os últimos ~4 exercícios de qualquer forma */
const PERIOD_START = 1_262_304_000

/**
 * Yahoo Finance (`/ws/fundamentals-timeseries`), gratuito e sem chave: lucro,
 * caixa livre e proventos pagos dos últimos exercícios (em geral 4) e lucro dos
 * últimos trimestres (em geral 5), numa chamada só.
 */
@Injectable()
export class YahooProfitHistoryProvider implements ProfitHistoryGateway {
  private readonly logger = new Logger(YahooProfitHistoryProvider.name)
  private readonly baseUrl =
    'https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries'

  constructor(private readonly httpService: HttpService) {}

  async fetchProfitHistory(ticker: string): Promise<ProfitHistory | null> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<YahooTimeseriesResponse>(
          `${this.baseUrl}/${encodeURIComponent(`${ticker}.SA`)}`,
          {
            params: {
              type: SERIES.join(','),
              period1: PERIOD_START,
              period2: Math.floor(Date.now() / 1000)
            },
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 15_000
          }
        )
      )

      return parseYahooProfitHistory(data)
    } catch (error) {
      this.logger.error(
        `Failed to fetch the profit history from Yahoo for ticker: ${ticker}`,
        error instanceof Error ? error.message : error
      )
      return null
    }
  }
}

export function parseYahooProfitHistory(
  data: YahooTimeseriesResponse
): ProfitHistory {
  return {
    annualNetIncome: readAnnual(data, 'annualNetIncome').map(
      ({ year, amount }) => ({ year, netIncome: amount })
    ),
    annualFreeCashFlow: readAnnual(data, 'annualFreeCashFlow'),
    // O Yahoo traz a saída de caixa com sinal negativo
    annualDividendsPaid: readAnnual(data, 'annualCashDividendsPaid').map(
      ({ year, amount }) => ({ year, amount: Math.abs(amount) })
    ),
    quarterlyNetIncome: readSeries(data, 'quarterlyNetIncome').map(
      ({ date, amount }) => ({ date, netIncome: amount })
    )
  }
}

function readSeries(
  data: YahooTimeseriesResponse,
  name: SeriesName
): Array<{ date: string; amount: number }> {
  const series =
    data?.timeseries?.result?.find((item) => item[name])?.[name] ?? []
  const byDate = new Map<string, number>()

  for (const item of series) {
    const date = item?.asOfDate
    const amount = item?.reportedValue?.raw

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    if (typeof amount !== 'number') continue

    byDate.set(date, amount)
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amount]) => ({ date, amount }))
}

function readAnnual(
  data: YahooTimeseriesResponse,
  name: SeriesName
): AnnualAmount[] {
  const byYear = new Map(
    readSeries(data, name).map(({ date, amount }) => [
      Number(date.slice(0, 4)),
      amount
    ])
  )

  return [...byYear.entries()].map(([year, amount]) => ({ year, amount }))
}
