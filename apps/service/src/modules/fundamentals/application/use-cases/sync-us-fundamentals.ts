import { Injectable, Logger } from '@nestjs/common'

import { UsFinancialsGateway } from '@/core/http/external/fundamentals/us-financials.gateway'
import {
  type UsMarketQuote,
  UsQuotesGateway
} from '@/core/http/external/fundamentals/us-quotes.gateway'

import { calcUsRatios, currenciesOf } from '../../domain/us-ratios'
import {
  type UsStockFundamentalsRecord,
  UsStockFundamentalsRepository
} from '../../domain/us-stock-fundamentals.repository'
import { FUNDAMENTALS_MAX_AGE_MS, RETRY_COOLDOWN_MS } from './sync-fundamentals'

/** Resultados e balanço mudam por trimestre: renovar uma vez por semana basta */
export const US_EARNINGS_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

const ON_DEMAND_DELAY_MS = 350

export interface SyncUsOptions {
  now?: Date
  /** Idade a partir da qual preço e valor de mercado são buscados de novo */
  quoteMaxAgeMs?: number
  /** Intervalo entre empresas no Yahoo */
  delayMs?: number
}

/**
 * Mantém os fundamentos das ações US pedidas: balanço pelo Yahoo (uma chamada
 * por empresa) e preço pela Nasdaq (uma chamada para todas).
 */
@Injectable()
export class SyncUsFundamentalsUseCase {
  private readonly logger = new Logger(SyncUsFundamentalsUseCase.name)
  /** Último fracasso por ticker, para não insistir no provider */
  private readonly failedAt = new Map<string, number>()
  private quotesFailedAt = 0
  /** Uma execução por vez: a seguinte já encontra o que a anterior gravou */
  private queue: Promise<void> = Promise.resolve()

  constructor(
    private readonly repository: UsStockFundamentalsRepository,
    private readonly quotesGateway: UsQuotesGateway,
    private readonly financialsGateway: UsFinancialsGateway
  ) {}

  /** Falhas não propagam: a consulta segue com o que houver gravado */
  execute(tickers: string[], options: SyncUsOptions = {}): Promise<void> {
    this.queue = this.queue
      .then(() => this.run(tickers, options))
      .catch((error) => {
        this.logger.error(
          'Failed to sync US stock fundamentals',
          error instanceof Error ? error.stack : error
        )
      })

    return this.queue
  }

  private async run(tickers: string[], options: SyncUsOptions) {
    const {
      now = new Date(),
      quoteMaxAgeMs = FUNDAMENTALS_MAX_AGE_MS,
      delayMs = ON_DEMAND_DELAY_MS
    } = options

    if (tickers.length === 0) {
      return
    }

    const records = new Map(
      (await this.repository.findByTickers(tickers)).map((record) => [
        record.ticker,
        record
      ])
    )
    const changed = new Set<string>()
    const rates = new Map<string, number>()
    let calls = 0

    const outdated = tickers.filter((ticker) => {
      const record = records.get(ticker)
      const failedAt = this.failedAt.get(ticker) ?? 0

      return (
        now.getTime() - failedAt >= RETRY_COOLDOWN_MS &&
        (!record ||
          now.getTime() - record.earningsUpdatedAt.getTime() >=
            US_EARNINGS_MAX_AGE_MS)
      )
    })

    let quotes: Map<string, UsMarketQuote> | null | undefined

    const loadQuotes = async () => {
      if (quotes !== undefined) {
        return quotes
      }

      if (now.getTime() - this.quotesFailedAt < RETRY_COOLDOWN_MS) {
        quotes = null
        return quotes
      }

      const list = await this.quotesGateway.fetchAll()

      if (!list) {
        this.quotesFailedAt = now.getTime()
      }

      quotes = list ? new Map(list.map((quote) => [quote.ticker, quote])) : null

      return quotes
    }

    for (const ticker of outdated) {
      if (calls++ > 0 && delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs))
      }

      const financials = await this.financialsGateway.fetchFinancials(ticker)

      if (!financials) {
        this.failedAt.set(ticker, now.getTime())
        continue
      }

      const isEmpty = Object.values(financials.series).every(
        (points) => points.length === 0
      )
      const previous = records.get(ticker)

      // Ticker que nenhuma fonte conhece não vira registro
      if (
        isEmpty &&
        !financials.isEtf &&
        !previous &&
        !(await loadQuotes())?.has(ticker)
      ) {
        this.failedAt.set(ticker, now.getTime())
        continue
      }

      for (const currency of currenciesOf(financials.series)) {
        if (rates.has(currency)) continue

        const rate = await this.financialsGateway.fetchUsdRate(currency)

        if (rate) {
          rates.set(currency, rate)
        }
      }

      records.set(ticker, {
        ticker,
        companyName: previous?.companyName ?? null,
        sector: previous?.sector ?? null,
        country: previous?.country ?? null,
        price: previous?.price ?? null,
        marketCap: previous?.marketCap ?? null,
        quoteFetchedAt: previous?.quoteFetchedAt ?? null,
        isEtf: financials.isEtf,
        ...calcUsRatios(financials.series, rates, now),
        earningsUpdatedAt: now
      })
      changed.add(ticker)
    }

    const unpriced = [...records.values()].filter(
      (record) =>
        !record.quoteFetchedAt ||
        now.getTime() - record.quoteFetchedAt.getTime() >= quoteMaxAgeMs
    )

    if (unpriced.length > 0) {
      const loaded = await loadQuotes()

      for (const record of loaded ? unpriced : []) {
        const quote = loaded?.get(record.ticker)

        records.set(record.ticker, {
          ...record,
          companyName: quote?.companyName ?? record.companyName,
          sector: quote?.sector ?? record.sector,
          country: quote?.country ?? record.country,
          price: quote?.price ?? null,
          marketCap: quote?.marketCap ?? null,
          quoteFetchedAt: now
        })
        changed.add(record.ticker)
      }
    }

    for (const ticker of changed) {
      await this.repository.save(
        records.get(ticker) as UsStockFundamentalsRecord
      )
    }
  }
}
