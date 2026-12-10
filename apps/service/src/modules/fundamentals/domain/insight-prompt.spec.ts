import { makeStockFundamentals } from '@test/factories/make-stock-fundamentals'
import { describe, expect, it } from 'vitest'

import { buildComplementaryIndicators } from './complementary-indicators'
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
      fetchedAt: new Date('2026-12-09T20:00:00Z'),
      currentRatio: null,
      profitConcentration: 48.48,
      profitConcentrationQuarter: '2T26'
    })

    const input = buildInsightInput({
      ...record,
      requestedAt: new Date('2026-12-09T20:30:00Z'),
      screening: screenStock(record),
      complementary: buildComplementaryIndicators(record)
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
    expect(input).toContain(
      'Informações complementares (não contam na triagem):'
    )
    expect(input).toContain('- Payout: 45% (em 2025).')
    expect(input).toContain('- Liquidez corrente: sem dado.')
    expect(input).toContain(
      '- Maior trimestre: 48,48% (2T26). Aviso: O 2T26 concentrou 48%'
    )
  })

  it.each([
    ['2026-12-09T20:30:00Z', '2026-12-09', '3T26', '2025-12-09'],
    ['2026-02-10T15:00:00Z', '2026-02-10', '4T25', '2025-02-10'],
    // Ainda é 31/03 em São Paulo
    ['2026-04-01T01:00:00Z', '2026-03-31', '4T25', '2025-03-31'],
    ['2026-04-01T12:00:00Z', '2026-04-01', '1T26', '2025-04-01']
  ])(
    'should anchor the research on the request date (%s)',
    (requestedAt, today, quarter, newsSince) => {
      const record = makeStockFundamentals({ ticker: 'TOTS3' })

      const input = buildInsightInput({
        ...record,
        requestedAt: new Date(requestedAt),
        screening: screenStock(record),
        complementary: buildComplementaryIndicators(record)
      })

      expect(input).toContain(`Hoje é ${today}.`)
      expect(input).toContain(`O último trimestre encerrado é o ${quarter}:`)
      expect(input).toContain(`Data limite das notícias: ${newsSince}.`)
    }
  )

  it('should keep the instructions free of buy or sell recommendations', () => {
    expect(INSIGHT_INSTRUCTIONS).toContain('Não faça recomendação de compra')
    expect(INSIGHT_INSTRUCTIONS).toContain('<result>')
  })
})
