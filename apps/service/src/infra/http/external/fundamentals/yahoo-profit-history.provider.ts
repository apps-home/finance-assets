import { HttpService } from '@nestjs/axios'
import { Injectable, Logger } from '@nestjs/common'
import { firstValueFrom } from 'rxjs'

import {
  type AnnualNetIncome,
  ProfitHistoryGateway
} from '@/core/http/external/fundamentals/profit-history.gateway'

interface YahooTimeseriesResponse {
  timeseries?: {
    result?: Array<{
      annualNetIncome?: Array<{
        asOfDate?: string
        reportedValue?: { raw?: number }
      } | null>
    }> | null
  }
}

/** 2010-01-01: o Yahoo devolve só os últimos ~4 exercícios de qualquer forma */
const PERIOD_START = 1_262_304_000

/**
 * Yahoo Finance (`/ws/fundamentals-timeseries`), gratuito e sem chave: lucro
 * líquido anual dos últimos exercícios (em geral 4), usado no CAGR do lucro.
 */
@Injectable()
export class YahooProfitHistoryProvider implements ProfitHistoryGateway {
  private readonly logger = new Logger(YahooProfitHistoryProvider.name)
  private readonly baseUrl =
    'https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries'

  constructor(private readonly httpService: HttpService) {}

  async fetchAnnualNetIncome(
    ticker: string
  ): Promise<AnnualNetIncome[] | null> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<YahooTimeseriesResponse>(
          `${this.baseUrl}/${encodeURIComponent(`${ticker}.SA`)}`,
          {
            params: {
              type: 'annualNetIncome',
              period1: PERIOD_START,
              period2: Math.floor(Date.now() / 1000)
            },
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 15_000
          }
        )
      )

      return parseYahooAnnualNetIncome(data)
    } catch (error) {
      this.logger.error(
        `Failed to fetch annual net income from Yahoo for ticker: ${ticker}`,
        error instanceof Error ? error.message : error
      )
      return null
    }
  }
}

export function parseYahooAnnualNetIncome(
  data: YahooTimeseriesResponse
): AnnualNetIncome[] {
  const series = data?.timeseries?.result?.[0]?.annualNetIncome ?? []
  const byYear = new Map<number, number>()

  for (const item of series) {
    const year = Number(item?.asOfDate?.slice(0, 4))
    const netIncome = item?.reportedValue?.raw

    if (!Number.isInteger(year) || typeof netIncome !== 'number') continue

    byYear.set(year, netIncome)
  }

  return [...byYear.entries()]
    .sort(([a], [b]) => a - b)
    .map(([year, netIncome]) => ({ year, netIncome }))
}
