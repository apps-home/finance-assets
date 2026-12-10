import { HttpService } from '@nestjs/axios'
import { Injectable, Logger } from '@nestjs/common'
import { firstValueFrom } from 'rxjs'

import {
  FundamentalsDataGateway,
  type MarketFundamentalsData
} from '@/core/http/external/fundamentals/fundamentals-data.gateway'

/** Colunas obrigatórias da tabela `#resultado`, pelo texto do cabeçalho */
const REQUIRED_COLUMNS = {
  ticker: 'Papel',
  price: 'Cotação',
  priceEarnings: 'P/L',
  dividendYield: 'Div.Yield',
  priceToEbit: 'P/EBIT',
  evToEbit: 'EV/EBIT',
  netMargin: 'Mrg. Líq.',
  returnOnEquity: 'ROE',
  avgDailyLiquidity: 'Liq.2meses'
} as const

/** Colunas complementares: se sumirem da página, só elas ficam sem dado */
const OPTIONAL_COLUMNS = {
  priceToBook: 'P/VP',
  evToEbitda: 'EV/EBITDA',
  returnOnInvestedCapital: 'ROIC',
  currentRatio: 'Liq. Corr.',
  revenueGrowth: 'Cresc. Rec.5a'
} as const

const COLUMNS = { ...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS }

/**
 * Fundamentus (`/resultado.php`), gratuito e sem chave: uma página com a
 * tabela de todas as ações. Não é uma API oficial: se o HTML mudar ou o site
 * bloquear a requisição, devolve `null` e o snapshot anterior continua valendo.
 */
@Injectable()
export class FundamentusFundamentalsProvider
  implements FundamentalsDataGateway
{
  private readonly logger = new Logger(FundamentusFundamentalsProvider.name)
  private readonly url = 'https://www.fundamentus.com.br/resultado.php'

  constructor(private readonly httpService: HttpService) {}

  async fetchAll(): Promise<MarketFundamentalsData[] | null> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<ArrayBuffer>(this.url, {
          responseType: 'arraybuffer',
          headers: { 'User-Agent': 'Mozilla/5.0' },
          timeout: 30_000
        })
      )

      // A página é servida em ISO-8859-1
      const html = new TextDecoder('latin1').decode(data)
      const rows = parseFundamentusHtml(html)

      if (rows.length === 0) {
        this.logger.warn('Fundamentus returned no stocks')
        return null
      }

      return rows
    } catch (error) {
      this.logger.error(
        'Failed to fetch fundamentals from Fundamentus',
        error instanceof Error ? error.message : error
      )
      return null
    }
  }
}

/** Lê a tabela `#resultado` do Fundamentus */
export function parseFundamentusHtml(html: string): MarketFundamentalsData[] {
  const table = html.match(
    /<table[^>]*id="resultado"[^>]*>([\s\S]*?)<\/table>/i
  )?.[1]

  if (!table) {
    return []
  }

  const headers = [...table.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)].map(
    (match) => cleanText(match[1])
  )
  const index = Object.fromEntries(
    Object.entries(COLUMNS).map(([key, label]) => [key, headers.indexOf(label)])
  ) as Record<keyof typeof COLUMNS, number>

  const required = Object.keys(
    REQUIRED_COLUMNS
  ) as (keyof typeof REQUIRED_COLUMNS)[]

  if (required.some((key) => index[key] < 0)) {
    return []
  }

  const body = table.split(/<tbody[^>]*>/i)[1] ?? ''
  const byTicker = new Map<string, MarketFundamentalsData>()

  for (const [, row] of body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(
      (match) => match[1]
    )
    const ticker = cleanText(cells[index.ticker] ?? '').toUpperCase()

    if (!ticker) continue

    const value = (key: keyof typeof COLUMNS) =>
      parseBrazilianNumber(cleanText(cells[index[key]] ?? ''))

    byTicker.set(ticker, {
      ticker,
      companyName:
        decodeEntities(
          cells[index.ticker]?.match(/title="([^"]*)"/i)?.[1]?.trim() ?? ''
        ) || null,
      price: nonZero(value('price')),
      dividendYield: value('dividendYield'),
      priceEarnings: nonZero(value('priceEarnings')),
      returnOnEquity: nonZero(value('returnOnEquity')),
      netMargin: nonZero(value('netMargin')),
      netDebtToEbit: netDebtToEbit(value('evToEbit'), value('priceToEbit')),
      avgDailyLiquidity: value('avgDailyLiquidity'),
      priceToBook: nonZero(value('priceToBook')),
      evToEbitda: nonZero(value('evToEbitda')),
      returnOnInvestedCapital: nonZero(value('returnOnInvestedCapital')),
      currentRatio: nonZero(value('currentRatio')),
      revenueGrowth: nonZero(value('revenueGrowth'))
    })
  }

  return [...byTicker.values()]
}

/**
 * Dívida líquida / EBIT a partir de EV/EBIT − P/EBIT: como EV = valor de
 * mercado + dívida líquida, a diferença é dívida líquida ÷ EBIT. Sem EBIT
 * (zeros, como em bancos) ou com EBIT negativo a razão não tem sentido.
 */
function netDebtToEbit(
  evToEbit: number | null,
  priceToEbit: number | null
): number | null {
  if (!evToEbit || !priceToEbit || priceToEbit < 0) {
    return null
  }

  return Math.round((evToEbit - priceToEbit) * 100) / 100
}

/** O Fundamentus mostra 0 quando não tem o dado */
function nonZero(value: number | null): number | null {
  return value === 0 ? null : value
}

/** "1.039.600.000,00" | "-3,56" | "8,72%" -> número */
function parseBrazilianNumber(text: string): number | null {
  const normalized = text.replace(/%$/, '').replace(/\./g, '').replace(',', '.')

  if (!normalized || normalized === '-') {
    return null
  }

  const parsed = Number(normalized)

  return Number.isFinite(parsed) ? parsed : null
}

function cleanText(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, '')).trim()
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
}
