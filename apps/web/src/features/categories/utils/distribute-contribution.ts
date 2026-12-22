import { CategoryAllocation } from '@/features/categories/types/allocation'

export interface ContributionSplit {
  categoryId: string
  /** Quanto aportar na categoria, em R$ */
  amount: number
  /** Percentual da categoria na carteira depois do aporte */
  resultingPercentage: number
}

/**
 * Divide um aporte (em R$) entre as categorias com meta, sem vender nada:
 * primeiro cobre o que falta para cada categoria chegar à meta no patrimônio
 * pós-aporte; se o aporte não cobre tudo, divide na proporção do que falta.
 * O que sobrar depois de todas na meta segue a proporção das metas.
 */
export function distributeContribution(
  allocations: CategoryAllocation[],
  amount: number
): ContributionSplit[] {
  const targeted = allocations.filter(
    (item) => item.targetPercentage != null && item.targetPercentage > 0
  )

  if (amount <= 0 || targeted.length === 0) {
    return []
  }

  const newTotal =
    allocations.reduce((sum, item) => sum + item.balanceInBRL, 0) + amount

  const deficits = targeted.map((item) =>
    Math.max(
      0,
      ((item.targetPercentage as number) / 100) * newTotal - item.balanceInBRL
    )
  )
  const totalDeficit = deficits.reduce((sum, value) => sum + value, 0)
  // A sobra não vai para quem já está acima da meta (quando há outras abaixo)
  const eligible = targeted.map(
    (_, index) => totalDeficit <= 0 || deficits[index] > 0
  )
  const totalTarget = targeted.reduce(
    (sum, item, index) =>
      eligible[index] ? sum + (item.targetPercentage as number) : sum,
    0
  )

  const raw = targeted.map((item, index) => {
    const byTarget = eligible[index]
      ? (item.targetPercentage as number) / totalTarget
      : 0

    if (totalDeficit <= 0) return amount * byTarget
    if (totalDeficit >= amount) return amount * (deficits[index] / totalDeficit)

    return deficits[index] + (amount - totalDeficit) * byTarget
  })

  const rounded = roundToTotal(raw, amount)

  return targeted
    .map((item, index) => ({
      categoryId: item.categoryId,
      amount: rounded[index],
      resultingPercentage:
        ((item.balanceInBRL + rounded[index]) / newTotal) * 100
    }))
    .sort((a, b) => b.amount - a.amount)
}

/**
 * Arredonda para centavos fechando o total: corta as frações e entrega os
 * centavos que sobraram a quem perdeu mais no corte (nunca fica negativo).
 */
function roundToTotal(values: number[], total: number): number[] {
  // A folga evita que 0,29 * 100 = 28,999… perca um centavo no corte
  const cents = values.map((value) => Math.floor(value * 100 + 1e-6))
  const leftover =
    Math.round(total * 100) - cents.reduce((sum, value) => sum + value, 0)

  const byLoss = values
    .map((value, index) => ({ index, loss: value * 100 - cents[index] }))
    .sort((a, b) => b.loss - a.loss)

  for (const { index } of byLoss.slice(0, Math.max(0, leftover))) cents[index]++

  return cents.map((value) => value / 100)
}
