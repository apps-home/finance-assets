import type { FiiFundamentalsRecord } from './fii-fundamentals.repository'

/**
 * `BRICK`: tem imóveis alugados. `PAPER`: recebíveis (CRI), fundos de fundos e
 * Fiagros. `UNKNOWN`: o segmento é de imóveis, mas faltam os dados deles.
 */
export type FiiKind = 'BRICK' | 'PAPER' | 'UNKNOWN'

export const FII_KINDS: FiiKind[] = ['BRICK', 'PAPER', 'UNKNOWN']

const PROPERTY_SEGMENTS = new Set([
  'Shoppings',
  'Logística',
  'Varejo',
  'Escritórios',
  'Residencial',
  'Hotel',
  'Hospital',
  'Lajes Corporativas'
])

/**
 * O Fundamentus não informa se o fundo é de tijolo ou de papel, e o segmento
 * engana (MXRF11, de papel, aparece como Logística). O que separa é a receita
 * de aluguel: fundo de papel pode até ter imóveis retomados, mas sem cap rate.
 */
export function classifyFii(
  data: Pick<FiiFundamentalsRecord, 'propertyCount' | 'capRate' | 'segment'>
): FiiKind {
  const hasProperties = (data.propertyCount ?? 0) > 0

  if (hasProperties && data.capRate !== null) {
    return 'BRICK'
  }

  return !hasProperties && PROPERTY_SEGMENTS.has(data.segment ?? '')
    ? 'UNKNOWN'
    : 'PAPER'
}
