import {
  MIN_AVG_DAILY_LIQUIDITY,
  SCREENING_RULES,
  type ScreeningIndicatorKey
} from './screening-criteria'
import type { StockFundamentalsRecord } from './stock-fundamentals.repository'

export type IndicatorStatus = 'PASS' | 'FAIL' | 'MISSING'

export type ScreeningVerdict = 'APPROVED' | 'PARTIAL' | 'REJECTED' | 'NO_DATA'

export interface IndicatorResult<K extends string = ScreeningIndicatorKey> {
  key: K
  label: string
  rule: string
  value: number | null
  status: IndicatorStatus
  /** Complemento do valor (ex.: "em 3 anos" no CAGR do lucro) */
  note: string | null
  /** Valor que passa no filtro mas merece conferência */
  warning: string | null
}

export interface Screening<
  I extends IndicatorResult<string> = IndicatorResult
> {
  indicators: I[]
  avgDailyLiquidity: number | null
  /** `null` quando a liquidez não é conhecida */
  liquidityOk: boolean | null
  /** Filtros aprovados */
  passed: number
  /** Filtros com dado (aprovados + reprovados) */
  evaluated: number
  /** Indicadores com aviso */
  warnings: number
  total: number
  verdict: ScreeningVerdict
}

export type StockScreening = Screening

/**
 * Aplica os 6 filtros a uma ação. Indicador sem dado (ex.: margem e dívida de
 * bancos) fica `MISSING`: não conta como aprovado, mas é mostrado à parte.
 */
export function screenStock(
  data: Pick<
    StockFundamentalsRecord,
    ScreeningIndicatorKey | 'avgDailyLiquidity' | 'profitCagrYears'
  >
): StockScreening {
  const indicators = SCREENING_RULES.map((rule): IndicatorResult => {
    const value = data[rule.key]
    const status: IndicatorStatus =
      value === null ? 'MISSING' : rule.passes(value) ? 'PASS' : 'FAIL'

    return {
      key: rule.key,
      label: rule.label,
      rule: rule.rule,
      value,
      status,
      note:
        rule.key === 'profitCagr' && value !== null && data.profitCagrYears
          ? `em ${data.profitCagrYears} ${data.profitCagrYears === 1 ? 'ano' : 'anos'}`
          : null,
      warning: value !== null && rule.warn ? rule.warn(value) : null
    }
  })

  return summarizeScreening(
    indicators,
    data.avgDailyLiquidity,
    MIN_AVG_DAILY_LIQUIDITY
  )
}

/** Nota e veredito a partir dos indicadores já avaliados (ações e FIIs) */
export function summarizeScreening<I extends IndicatorResult<string>>(
  indicators: I[],
  avgDailyLiquidity: number | null,
  minLiquidity: number
): Screening<I> {
  const passed = indicators.filter((item) => item.status === 'PASS').length
  const evaluated = indicators.filter(
    (item) => item.status !== 'MISSING'
  ).length
  const total = indicators.length
  const warnings = indicators.filter((item) => item.warning).length

  return {
    indicators,
    avgDailyLiquidity,
    liquidityOk:
      avgDailyLiquidity === null ? null : avgDailyLiquidity >= minLiquidity,
    passed,
    evaluated,
    warnings,
    total,
    verdict: verdictOf(passed, evaluated, total)
  }
}

function verdictOf(
  passed: number,
  evaluated: number,
  total: number
): ScreeningVerdict {
  if (evaluated === 0) {
    return 'NO_DATA'
  }

  if (passed === total) {
    return 'APPROVED'
  }

  // Metade ou mais dos filtros aprovados
  return passed * 2 >= total ? 'PARTIAL' : 'REJECTED'
}
