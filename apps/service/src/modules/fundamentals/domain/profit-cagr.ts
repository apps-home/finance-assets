import type { AnnualNetIncome } from '@/core/http/external/fundamentals/profit-history.gateway'

/** Janela máxima do CAGR, como nos screeners ("CAGR lucros 5 anos") */
export const MAX_CAGR_YEARS = 5

export interface ProfitCagr {
  /** Crescimento anual composto do lucro, em % */
  cagr: number
  /** Anos entre o primeiro e o último exercício usados */
  years: number
}

/**
 * CAGR do lucro líquido entre o exercício mais antigo (dentro da janela) e o
 * mais recente. Sem sentido com lucro inicial ou final ≤ 0, ou com menos de
 * 2 exercícios: devolve `null`.
 */
export function calcProfitCagr(series: AnnualNetIncome[]): ProfitCagr | null {
  if (series.length < 2) {
    return null
  }

  const sorted = [...series].sort((a, b) => a.year - b.year)
  const last = sorted[sorted.length - 1]
  const first =
    sorted.find((item) => last.year - item.year <= MAX_CAGR_YEARS) ?? sorted[0]
  const years = last.year - first.year

  if (years <= 0 || first.netIncome <= 0 || last.netIncome <= 0) {
    return null
  }

  const cagr = ((last.netIncome / first.netIncome) ** (1 / years) - 1) * 100

  return { cagr: Math.round(cagr * 100) / 100, years }
}
