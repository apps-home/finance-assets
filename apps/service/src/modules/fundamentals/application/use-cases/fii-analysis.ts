import type { FiiFundamentalsRecord } from '../../domain/fii-fundamentals.repository'
import { classifyFii, type FiiKind } from '../../domain/fii-kind'
import {
  type FiiScreening,
  type IndicatorUnit,
  screenFii
} from '../../domain/fii-screening'

/** Cap rate acima disso vem de avaliação de imóvel errada ou defasada */
const IMPLAUSIBLE_CAP_RATE_ABOVE = 30

/** Informação fora da nota */
export interface FiiComplementaryIndicator {
  key: 'ffoYield' | 'capRate'
  label: string
  description: string
  unit: IndicatorUnit
  value: number | null
  note: string | null
  warning: string | null
}

export interface FiiAnalysis {
  ticker: string
  companyName: string | null
  kind: FiiKind
  price: number | null
  fetchedAt: Date
  screening: FiiScreening
  complementary: FiiComplementaryIndicator[]
}

export function toFiiAnalysis(record: FiiFundamentalsRecord): FiiAnalysis {
  const kind = classifyFii(record)

  return {
    ticker: record.ticker,
    companyName: record.companyName,
    kind,
    price: record.price,
    fetchedAt: record.fetchedAt,
    screening: screenFii(record),
    complementary: complementaryOf(record, kind)
  }
}

function complementaryOf(
  record: FiiFundamentalsRecord,
  kind: FiiKind
): FiiComplementaryIndicator[] {
  const ffoYield: FiiComplementaryIndicator = {
    key: 'ffoYield',
    label: 'FFO Yield',
    description:
      'Resultado recorrente dos últimos 12 meses em relação ao preço, sem ganhos com venda de ativos.',
    unit: 'PERCENT',
    value: record.ffoYield,
    note: null,
    warning: null
  }

  if (kind === 'PAPER') {
    return [ffoYield]
  }

  const isPlausible =
    record.capRate !== null &&
    record.capRate > 0 &&
    record.capRate <= IMPLAUSIBLE_CAP_RATE_ABOVE

  return [
    ffoYield,
    {
      key: 'capRate',
      label: 'Cap rate',
      description: 'Aluguel anual em relação ao valor dos imóveis.',
      unit: 'PERCENT',
      value: isPlausible ? record.capRate : null,
      note: null,
      warning: null
    }
  ]
}
