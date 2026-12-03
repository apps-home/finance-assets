import { type MonthRef, monthIndex } from '@/core/utils/month'

import type { PortfolioRecord } from './performance-calculator'

/** Registro mensal com o aporte como foi informado (`null` = vazio) */
export interface RecordWithOptionalContribution extends MonthRef {
  categoryId: string
  amount: number
  contribution: number | null
  dividends: number
  /** A categoria aceita aporte estimado (ex.: renda fixa em R$) */
  estimable: boolean
}

/**
 * Aporte que faz o retorno do mês, pelo Modified Dietz, ser igual a
 * `benchmarkPct`. Resolve `(fim − início − A + proventos) / (início + A/2) = r`.
 */
export function estimateContribution(input: {
  startValue: number
  endValue: number
  dividends: number
  benchmarkPct: number
}): number {
  const { startValue, endValue, dividends, benchmarkPct } = input
  const rate = benchmarkPct / 100

  return (endValue - startValue * (1 + rate) + dividends) / (1 + rate / 2)
}

/**
 * Preenche o aporte não informado (vazio ou zero) das categorias estimáveis,
 * supondo que o saldo anterior rendeu o benchmark no mês: o que passar disso é
 * aporte e o que faltar é resgate. Sem saldo no mês anterior ou sem benchmark
 * do mês, o aporte fica zero (categoria nova já entra inteira como aporte).
 */
export function fillEstimatedContributions(
  records: RecordWithOptionalContribution[],
  benchmarkByMonth: Map<number, number>
): PortfolioRecord[] {
  const byKey = new Map(
    records.map((record) => [
      `${record.categoryId}:${monthIndex(record)}`,
      record
    ])
  )

  return records.map(({ estimable, contribution, ...record }) => {
    if (contribution) {
      return { ...record, contribution }
    }

    const index = monthIndex(record)
    const previous = byKey.get(`${record.categoryId}:${index - 1}`)
    const benchmarkPct = benchmarkByMonth.get(index)

    if (!estimable || !previous?.amount || benchmarkPct === undefined) {
      return { ...record, contribution: 0 }
    }

    return {
      ...record,
      contribution: estimateContribution({
        startValue: previous.amount,
        endValue: record.amount,
        dividends: record.dividends,
        benchmarkPct
      })
    }
  })
}
