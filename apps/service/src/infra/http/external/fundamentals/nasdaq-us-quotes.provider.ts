import { HttpService } from '@nestjs/axios'
import { Injectable, Logger } from '@nestjs/common'
import { firstValueFrom } from 'rxjs'

import {
  type UsMarketQuote,
  UsQuotesGateway
} from '@/core/http/external/fundamentals/us-quotes.gateway'

interface NasdaqScreenerResponse {
  data?: {
    rows?: Array<{
      symbol?: string
      name?: string
      lastsale?: string
      marketCap?: string
      country?: string
      sector?: string
    }> | null
  } | null
}

/** Menos linhas que isso indica resposta quebrada, não o mercado inteiro */
const MIN_EXPECTED_ROWS = 1_000

/**
 * Tabela de ações do site da Nasdaq (não é uma API oficial): uma requisição traz
 * preço, valor de mercado, país e setor de todas as listadas nos EUA.
 */
@Injectable()
export class NasdaqUsQuotesProvider implements UsQuotesGateway {
  private readonly logger = new Logger(NasdaqUsQuotesProvider.name)
  private readonly url = 'https://api.nasdaq.com/api/screener/stocks'

  constructor(private readonly httpService: HttpService) {}

  async fetchAll(): Promise<UsMarketQuote[] | null> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<NasdaqScreenerResponse>(this.url, {
          params: {
            tableonly: true,
            limit: 25,
            offset: 0,
            download: true
          },
          headers: { 'User-Agent': 'Mozilla/5.0' },
          timeout: 30_000
        })
      )

      const quotes = parseNasdaqQuotes(data)

      if (quotes.length < MIN_EXPECTED_ROWS) {
        this.logger.warn(`Nasdaq returned only ${quotes.length} stocks`)
        return null
      }

      return quotes
    } catch (error) {
      this.logger.error(
        'Failed to fetch the stock table from Nasdaq',
        error instanceof Error ? error.message : error
      )
      return null
    }
  }
}

export function parseNasdaqQuotes(
  data: NasdaqScreenerResponse
): UsMarketQuote[] {
  return (data?.data?.rows ?? []).flatMap((row) => {
    const symbol = row.symbol?.trim().toUpperCase()

    if (!symbol) return []

    return [
      {
        // BRK/B → BRK.B
        ticker: symbol.replace('/', '.'),
        companyName: shortenCompanyName(row.name),
        price: toPositiveNumber(row.lastsale),
        marketCap: toPositiveNumber(row.marketCap),
        country: row.country?.trim() || null,
        sector: row.sector?.trim() || null
      }
    ]
  })
}

/** "$352.50" → 352.5; vazio ou zero → `null` */
function toPositiveNumber(value: string | undefined): number | null {
  const number = Number(value?.replace(/[$,]/g, ''))

  return Number.isFinite(number) && number > 0 ? number : null
}

/** "Apple Inc. Common Stock" → "Apple Inc." */
function shortenCompanyName(name: string | undefined): string | null {
  const short = name
    ?.replace(
      /\s+(Class [A-Z]\b|Common Stock|Common Shares|Ordinary Shares|American Depositary|Capital Stock).*$/i,
      ''
    )
    .trim()

  return short || null
}
