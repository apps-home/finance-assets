import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  parseFundamentusFiiHtml,
  shortenFundName
} from './fundamentus-fii.provider'

// Recorte real de https://www.fundamentus.com.br/fii_resultado.php (dez/2026)
const HTML = readFileSync(
  join(
    __dirname,
    '../../../../../test/fixtures/fundamentus-fii-resultado.html'
  ),
  'utf-8'
)

function fii(ticker: string) {
  return parseFundamentusFiiHtml(HTML).find((item) => item.ticker === ticker)
}

describe('parseFundamentusFiiHtml', () => {
  it('should map the columns and the Brazilian number format', () => {
    expect(parseFundamentusFiiHtml(HTML)).toHaveLength(6)
    expect(fii('HGLG11')).toEqual({
      ticker: 'HGLG11',
      companyName: 'PÁTRIA LOG',
      segment: 'Multicategoria',
      price: 141.77,
      ffoYield: 8.08,
      dividendYield: 9.48,
      priceToBook: 0.86,
      marketCap: 6_577_910_000,
      avgDailyLiquidity: 16_194_800,
      propertyCount: 36,
      capRate: 10.47,
      vacancy: 2.45
    })
  })

  it('should treat a zero cap rate and a zero dividend yield as missing', () => {
    expect(fii('MXRF11')).toMatchObject({ propertyCount: 18, capRate: null })
    expect(fii('KNCA11')).toMatchObject({
      dividendYield: null,
      ffoYield: 13.33
    })
  })

  it('should keep a real zero vacancy', () => {
    expect(fii('TRXF11')?.vacancy).toBe(0)
  })

  it('should return nothing when the table or a column changes', () => {
    expect(parseFundamentusFiiHtml('<html></html>')).toEqual([])
    expect(parseFundamentusFiiHtml(HTML.replace('FFO Yield', 'Outra'))).toEqual(
      []
    )
  })
})

describe('shortenFundName', () => {
  it.each([
    [
      'PÁTRIA LOG - FUNDO DE INVESTIMENTO IMOBILIÁRIO - RESPONSABILIDADE LIMITADA',
      'PÁTRIA LOG'
    ],
    [
      'FUNDO DE INVESTIMENTO IMOBILIÁRIO - FII REC RECEBÍVEIS IMOBILIÁRIOS - RESPONSABILIDADE LIMITADA',
      'REC RECEBÍVEIS IMOBILIÁRIOS'
    ],
    ['FATOR VERITA FUNDO DE INVESTIMENTO IMOBILIARIO', 'FATOR VERITA'],
    ['FUNDO DE INVESTIMENTO IMOBILIÁRIO', 'FUNDO DE INVESTIMENTO IMOBILIÁRIO'],
    [null, null]
  ])('should shorten %s', (name, expected) => {
    expect(shortenFundName(name)).toBe(expected)
  })
})
