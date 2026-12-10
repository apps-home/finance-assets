import { HttpService } from '@nestjs/axios'
import { Injectable, Logger } from '@nestjs/common'
import { firstValueFrom } from 'rxjs'

import {
  FiiDataGateway,
  type MarketFiiData
} from '@/core/http/external/fundamentals/fii-data.gateway'

import {
  cleanText,
  nonZero,
  parseBrazilianNumber,
  readTitle
} from './fundamentus-html'

/** Colunas da tabela `#tabelaResultado`, pelo texto do cabeçalho */
const COLUMNS = {
  ticker: 'Papel',
  segment: 'Segmento',
  price: 'Cotação',
  ffoYield: 'FFO Yield',
  dividendYield: 'Dividend Yield',
  priceToBook: 'P/VP',
  marketCap: 'Valor de Mercado',
  avgDailyLiquidity: 'Liquidez',
  propertyCount: 'Qtd de imóveis',
  capRate: 'Cap Rate',
  vacancy: 'Vacância Média'
} as const

/**
 * FIIs do Fundamentus (`/fii_resultado.php`): uma página com todos os fundos.
 * Como a de ações, não é uma API oficial: se o HTML mudar ou o site bloquear a
 * requisição, devolve `null` e o snapshot anterior continua valendo.
 */
@Injectable()
export class FundamentusFiiProvider implements FiiDataGateway {
  private readonly logger = new Logger(FundamentusFiiProvider.name)
  private readonly url = 'https://www.fundamentus.com.br/fii_resultado.php'

  constructor(private readonly httpService: HttpService) {}

  async fetchAll(): Promise<MarketFiiData[] | null> {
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
      const rows = parseFundamentusFiiHtml(html)

      if (rows.length === 0) {
        this.logger.warn('Fundamentus returned no FIIs')
        return null
      }

      return rows
    } catch (error) {
      this.logger.error(
        'Failed to fetch FIIs from Fundamentus',
        error instanceof Error ? error.message : error
      )
      return null
    }
  }
}

export function parseFundamentusFiiHtml(html: string): MarketFiiData[] {
  const table = html.match(
    /<table[^>]*id="tabelaResultado"[^>]*>([\s\S]*?)<\/table>/i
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

  if (Object.values(index).some((position) => position < 0)) {
    return []
  }

  const body = table.split(/<tbody[^>]*>/i)[1] ?? ''
  const byTicker = new Map<string, MarketFiiData>()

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
      companyName: shortenFundName(readTitle(cells[index.ticker] ?? '')),
      segment: cleanText(cells[index.segment] ?? '') || null,
      price: nonZero(value('price')),
      ffoYield: nonZero(value('ffoYield')),
      // Zero aqui é falta de dado: aparece em fundos que pagam todo mês
      dividendYield: nonZero(value('dividendYield')),
      priceToBook: nonZero(value('priceToBook')),
      marketCap: nonZero(value('marketCap')),
      avgDailyLiquidity: value('avgDailyLiquidity'),
      propertyCount: value('propertyCount'),
      capRate: nonZero(value('capRate')),
      // Zero é real: fundo de tijolo sem vacância
      vacancy: value('vacancy')
    })
  }

  return [...byTicker.values()]
}

/**
 * Tira do nome o que se repete em todos os fundos ("FUNDO DE INVESTIMENTO
 * IMOBILIÁRIO", "FII", "RESPONSABILIDADE LIMITADA").
 */
export function shortenFundName(name: string | null): string | null {
  const short = name
    ?.replace(/(?:(?:DE|-)\s+)?RESPONSABILIDADE\s+LIMITADA/gi, ' ')
    .replace(/FUNDO\s+DE\s+INVESTIMENTOS?\s+IMOBILI[ÁA]RIOS?/gi, ' ')
    .replace(/(^|[\s-])FII(?=$|[\s-])/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s–-]+|[\s–-]+$/g, '')
    .replace(/(?:\s[–-])+(?=\s[–-]\s)/g, '')

  return short || name
}
