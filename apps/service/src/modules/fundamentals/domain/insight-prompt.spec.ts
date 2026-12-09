import { makeStockFundamentals } from '@test/factories/make-stock-fundamentals'
import { describe, expect, it } from 'vitest'

import { buildInsightInput, INSIGHT_INSTRUCTIONS } from './insight-prompt'
import { screenStock } from './screen-stock'

describe('buildInsightInput', () => {
  it('should describe the stock and every screening result', () => {
    const record = makeStockFundamentals({
      ticker: 'GRND3',
      companyName: 'GRENDENE',
      price: 5.5,
      dividendYield: 41.38,
      netMargin: null,
      fetchedAt: new Date('2026-12-09T20:00:00Z')
    })

    const input = buildInsightInput({
      ...record,
      screening: screenStock(record)
    })

    expect(input).toContain('Analise a ação GRND3 (GRENDENE), negociada na B3.')
    expect(input).toContain('Triagem de 2026-12-09')
    expect(input).toContain('Cotação na data da triagem: R$ 5,5.')
    expect(input).toMatch(
      /Dividend Yield \[dividendYield\]: 41,38\. Regra: > 6%\. Resultado: aprovado\. Aviso: DY muito alto/
    )
    expect(input).toContain(
      'Margem líquida [netMargin]: sem dado. Regra: ≥ 10%. Resultado: sem dado.'
    )
    expect(input).toContain('Liquidez média diária (2 meses)')
  })

  it('should keep the instructions free of buy or sell recommendations', () => {
    expect(INSIGHT_INSTRUCTIONS).toContain('Não faça recomendação de compra')
    expect(INSIGHT_INSTRUCTIONS).toContain('<result>')
  })
})
