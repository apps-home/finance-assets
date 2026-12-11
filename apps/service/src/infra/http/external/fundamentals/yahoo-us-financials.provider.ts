import { HttpService } from '@nestjs/axios'
import { Injectable, Logger } from '@nestjs/common'
import { firstValueFrom } from 'rxjs'

import {
  US_FINANCIAL_SERIES,
  type UsFinancials,
  UsFinancialsGateway
} from '@/core/http/external/fundamentals/us-financials.gateway'

import { readSeries, type YahooTimeseriesResponse } from './yahoo-timeseries'

interface YahooChartMetaResponse {
  chart?: {
    result?: Array<{
      meta?: { instrumentType?: string; regularMarketPrice?: number }
    }> | null
  }
}

/** 2010-01-01: o Yahoo devolve só os últimos exercícios de qualquer forma */
const PERIOD_START = 1_262_304_000

// Com um User-Agent de navegador o Yahoo responde 429
const REQUEST_CONFIG = {
  headers: { 'User-Agent': 'Mozilla/5.0' },
  timeout: 15_000
}

/** Yahoo Finance, gratuito e sem chave: resultados, balanço e câmbio */
@Injectable()
export class YahooUsFinancialsProvider implements UsFinancialsGateway {
  private readonly logger = new Logger(YahooUsFinancialsProvider.name)
  private readonly timeseriesUrl =
    'https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries'
  private readonly chartUrl =
    'https://query1.finance.yahoo.com/v8/finance/chart'

  constructor(private readonly httpService: HttpService) {}

  async fetchFinancials(ticker: string): Promise<UsFinancials | null> {
    // BRK.B → BRK-B
    const symbol = ticker.replace('.', '-')

    try {
      const { data } = await firstValueFrom(
        this.httpService.get<YahooTimeseriesResponse>(
          `${this.timeseriesUrl}/${encodeURIComponent(symbol)}`,
          {
            ...REQUEST_CONFIG,
            params: {
              type: US_FINANCIAL_SERIES.join(','),
              period1: PERIOD_START,
              period2: Math.floor(Date.now() / 1000)
            }
          }
        )
      )

      const series = parseYahooUsFinancials(data)
      const isEmpty = Object.values(series).every((points) => !points.length)

      // Sem nenhum dado: pergunta o tipo, para separar ETF de falta de dado
      const isEtf =
        isEmpty && (await this.fetchInstrumentType(symbol)) === 'ETF'

      return { isEtf, series }
    } catch (error) {
      this.logger.error(
        `Failed to fetch the financials from Yahoo for ticker: ${ticker}`,
        error instanceof Error ? error.message : error
      )
      return null
    }
  }

  async fetchUsdRate(currency: string): Promise<number | null> {
    try {
      const meta = await this.fetchChartMeta(`${currency}USD=X`)
      const rate = meta?.regularMarketPrice

      return rate && rate > 0 ? rate : null
    } catch (error) {
      this.logger.error(
        `Failed to fetch the ${currency} rate from Yahoo`,
        error instanceof Error ? error.message : error
      )
      return null
    }
  }

  private async fetchInstrumentType(symbol: string): Promise<string | null> {
    const meta = await this.fetchChartMeta(symbol).catch(() => null)

    return meta?.instrumentType ?? null
  }

  private async fetchChartMeta(symbol: string) {
    const { data } = await firstValueFrom(
      this.httpService.get<YahooChartMetaResponse>(
        `${this.chartUrl}/${encodeURIComponent(symbol)}`,
        REQUEST_CONFIG
      )
    )

    return data?.chart?.result?.[0]?.meta ?? null
  }
}

export function parseYahooUsFinancials(
  data: YahooTimeseriesResponse
): UsFinancials['series'] {
  return Object.fromEntries(
    US_FINANCIAL_SERIES.map((name) => [
      name,
      readSeries(data, name).map(({ date, amount, currency }) => ({
        date,
        amount,
        currency: currency ?? 'USD'
      }))
    ])
  ) as UsFinancials['series']
}
