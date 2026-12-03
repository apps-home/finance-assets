import type { Budget } from '../api/types'

const competenceKey = (year: number, month: number) => year * 12 + (month - 1)

const fromKey = (key: number) => ({
  year: Math.floor(key / 12),
  month: (key % 12) + 1
})

export interface PartialMonth {
  year: number
  month: number
  /** Categorias abertas que já têm registro no mês */
  recorded: number
  /** Categorias com saldo no último mês completo (as que precisam de registro) */
  expected: number
}

export interface ReferenceMonth {
  /** Último mês completo; `null` sem nenhum registro */
  reference: { year: number; month: number } | null
  /** Meses depois do último completo, do mais antigo ao mais novo */
  partialMonths: PartialMonth[]
}

/**
 * Mês completo é aquele em que toda categoria com saldo no mês anterior com
 * registros já tem registro (zerada não precisa). O primeiro mês com registros
 * é sempre completo. Os meses depois do último completo ficam parciais: ainda
 * estão sendo fechados e não devem aparecer como o patrimônio atual.
 */
export function findReferenceMonth(budgets: Budget[]): ReferenceMonth {
  const byKey = new Map<number, Map<string, number>>()

  for (const budget of budgets) {
    const key = competenceKey(budget.year, budget.month)
    const month = byKey.get(key) ?? new Map<string, number>()

    month.set(budget.categoryId, Number(budget.amount) || 0)
    byKey.set(key, month)
  }

  // Só contam meses com algum saldo (um mês só com zeros não é fechamento)
  const keys = [...byKey.keys()]
    .filter((key) => [...(byKey.get(key)?.values() ?? [])].some((v) => v > 0))
    .sort((a, b) => a - b)

  if (keys.length === 0) {
    return { reference: null, partialMonths: [] }
  }

  const openCategories = (key: number) =>
    [...(byKey.get(key) ?? new Map<string, number>())]
      .filter(([, amount]) => amount > 0)
      .map(([categoryId]) => categoryId)

  const coverage = (index: number) => {
    const current = byKey.get(keys[index]) ?? new Map<string, number>()
    const expected = index === 0 ? [] : openCategories(keys[index - 1])

    return {
      recorded: expected.filter((categoryId) => current.has(categoryId)).length,
      expected: expected.length
    }
  }

  let referenceIndex = keys.length - 1

  while (referenceIndex > 0) {
    const { recorded, expected } = coverage(referenceIndex)

    if (recorded === expected) break

    referenceIndex -= 1
  }

  // Parciais são comparados com o último mês completo, não com outro parcial
  const expected = openCategories(keys[referenceIndex])
  const partialMonths = keys.slice(referenceIndex + 1).map((key) => {
    const current = byKey.get(key) ?? new Map<string, number>()

    return {
      ...fromKey(key),
      recorded: expected.filter((categoryId) => current.has(categoryId)).length,
      expected: expected.length
    }
  })

  return { reference: fromKey(keys[referenceIndex]), partialMonths }
}

/** Remove os registros dos meses parciais */
export function withoutPartialMonths(
  budgets: Budget[],
  partialMonths: PartialMonth[]
): Budget[] {
  if (partialMonths.length === 0) return budgets

  const partialKeys = new Set(
    partialMonths.map((partial) => competenceKey(partial.year, partial.month))
  )

  return budgets.filter(
    (budget) => !partialKeys.has(competenceKey(budget.year, budget.month))
  )
}
