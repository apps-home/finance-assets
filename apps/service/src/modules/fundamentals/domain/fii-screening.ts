import type { FiiFundamentalsRecord } from './fii-fundamentals.repository'
import { classifyFii, type FiiKind } from './fii-kind'
import {
  type IndicatorResult,
  type Screening,
  summarizeScreening
} from './screen-stock'

export type FiiIndicatorKey =
  | 'dividendYield'
  | 'priceToBook'
  | 'incomeCoverage'
  | 'marketCap'
  | 'vacancy'
  | 'propertyCount'

export type IndicatorUnit = 'PERCENT' | 'MULTIPLE' | 'MONEY' | 'COUNT'

export interface FiiIndicatorResult extends IndicatorResult<FiiIndicatorKey> {
  unit: IndicatorUnit
}

export type FiiScreening = Screening<FiiIndicatorResult>

/** Liquidez média diária mínima (R$) para o FII entrar no ranking */
export const MIN_FII_DAILY_LIQUIDITY = 1_000_000

/**
 * Limites dos filtros, num lugar só para serem ajustados. O DY mínimo é maior
 * nos fundos de papel porque eles distribuem também a correção monetária.
 */
const MIN_DIVIDEND_YIELD = 8
const MIN_PAPER_DIVIDEND_YIELD = 10
const MAX_PRICE_TO_BOOK = 1.05
const MIN_INCOME_COVERAGE = 80
const MIN_MARKET_CAP = 500_000_000
const MAX_VACANCY = 10
const MIN_PROPERTIES = 5

const DIVIDEND_YIELD_WARNING_ABOVE = 18
const PRICE_TO_BOOK_WARNING_BELOW = 0.7

/**
 * Vários imóveis quase todos vazios não é plausível: o Fundamentus às vezes
 * parece trazer a ocupação no lugar da vacância (ex.: XPML11, 91,8%).
 */
const IMPLAUSIBLE_VACANCY_FROM = 80
const IMPLAUSIBLE_VACANCY_MIN_PROPERTIES = 3

interface FiiRule {
  key: FiiIndicatorKey
  label: string
  rule: string
  unit: IndicatorUnit
  value: number | null
  passes: (value: number) => boolean
  note?: string | null
  warn?: (value: number) => string | null
}

/**
 * Filtros de um FII: 6 para fundos de tijolo e 4 para os de papel, que não têm
 * vacância nem imóveis a avaliar. Sem o tipo conhecido valem os 6, e os de
 * imóveis ficam `MISSING`.
 */
export function screenFii(data: FiiFundamentalsRecord): FiiScreening {
  const indicators = rulesFor(data, classifyFii(data)).map(
    ({ passes, warn, note, ...rule }): FiiIndicatorResult => ({
      ...rule,
      status:
        rule.value === null ? 'MISSING' : passes(rule.value) ? 'PASS' : 'FAIL',
      note: note ?? null,
      warning: rule.value === null ? null : (warn?.(rule.value) ?? null)
    })
  )

  return summarizeScreening(
    indicators,
    data.avgDailyLiquidity,
    MIN_FII_DAILY_LIQUIDITY
  )
}

function rulesFor(data: FiiFundamentalsRecord, kind: FiiKind): FiiRule[] {
  const minDividendYield =
    kind === 'PAPER' ? MIN_PAPER_DIVIDEND_YIELD : MIN_DIVIDEND_YIELD

  const common: FiiRule[] = [
    {
      key: 'dividendYield',
      label: 'Dividend Yield',
      rule: `≥ ${minDividendYield}%`,
      unit: 'PERCENT',
      value: data.dividendYield,
      passes: (value) => value >= minDividendYield,
      warn: (value) =>
        value > DIVIDEND_YIELD_WARNING_ABOVE
          ? 'DY muito alto: pode incluir amortização ou ganho que não se repete, ou refletir risco maior'
          : null
    },
    {
      key: 'priceToBook',
      label: 'P/VP',
      rule: '≤ 1,05',
      unit: 'MULTIPLE',
      value: data.priceToBook,
      passes: (value) => value > 0 && value <= MAX_PRICE_TO_BOOK,
      warn: (value) =>
        value > 0 && value < PRICE_TO_BOOK_WARNING_BELOW
          ? 'Desconto grande sobre o patrimônio: o mercado pode estar vendo problema nos ativos'
          : null
    },
    {
      key: 'incomeCoverage',
      label: 'Cobertura do rendimento',
      rule: `≥ ${MIN_INCOME_COVERAGE}%`,
      unit: 'PERCENT',
      value: calcIncomeCoverage(data.ffoYield, data.dividendYield),
      note: 'resultado recorrente ÷ rendimentos',
      passes: (value) => value >= MIN_INCOME_COVERAGE
    },
    {
      key: 'marketCap',
      label: 'Valor de mercado',
      rule: '≥ R$ 500 mi',
      unit: 'MONEY',
      value: data.marketCap,
      passes: (value) => value >= MIN_MARKET_CAP
    }
  ]

  if (kind === 'PAPER') {
    return common
  }

  const isKnown = kind === 'BRICK'
  const isImplausible = isKnown && hasImplausibleVacancy(data)

  return [
    ...common,
    {
      key: 'vacancy',
      label: 'Vacância',
      rule: `≤ ${MAX_VACANCY}%`,
      unit: 'PERCENT',
      value: isKnown && !isImplausible ? data.vacancy : null,
      note: isImplausible ? 'valor inconsistente no Fundamentus' : null,
      passes: (value) => value <= MAX_VACANCY
    },
    {
      key: 'propertyCount',
      label: 'Imóveis',
      rule: `≥ ${MIN_PROPERTIES}`,
      unit: 'COUNT',
      value: isKnown ? data.propertyCount : null,
      passes: (value) => value >= MIN_PROPERTIES
    }
  ]
}

/**
 * Quanto do que foi distribuído em 12 meses veio do resultado recorrente, em %.
 * Os dois yields usam o mesmo preço, então a razão compara FFO e rendimentos.
 */
export function calcIncomeCoverage(
  ffoYield: number | null,
  dividendYield: number | null
): number | null {
  if (ffoYield === null || dividendYield === null || dividendYield <= 0) {
    return null
  }

  return Math.round((ffoYield / dividendYield) * 10_000) / 100
}

function hasImplausibleVacancy(data: FiiFundamentalsRecord): boolean {
  return (
    (data.vacancy ?? 0) >= IMPLAUSIBLE_VACANCY_FROM &&
    (data.propertyCount ?? 0) >= IMPLAUSIBLE_VACANCY_MIN_PROPERTIES
  )
}
