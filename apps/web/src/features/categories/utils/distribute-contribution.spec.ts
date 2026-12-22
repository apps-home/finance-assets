import { describe, expect, it } from 'vitest'

import { CategoryType } from '../api/types'
import type { CategoryAllocation } from '../types/allocation'
import {
  type ContributionSplit,
  distributeContribution
} from './distribute-contribution'

/** Categoria só com o que a conta usa: saldo em R$ e meta em % */
function category(
  categoryId: string,
  balanceInBRL: number,
  targetPercentage: number | null
): CategoryAllocation {
  return {
    categoryId,
    categoryName: categoryId,
    categoryType: CategoryType.VARIABLE_BR,
    currency: 'BRL',
    currentBalance: balanceInBRL,
    balanceInBRL,
    targetPercentage,
    actualPercentage: 0,
    gap: 0,
    status: 'NOT_SET',
    direction: 'ON_TARGET'
  }
}

const amounts = (splits: ContributionSplit[]) =>
  Object.fromEntries(splits.map((item) => [item.categoryId, item.amount]))

const totalInCents = (splits: ContributionSplit[]) =>
  splits.reduce((sum, item) => sum + Math.round(item.amount * 100), 0)

describe('distributeContribution', () => {
  it('splits by target when the portfolio is empty', () => {
    const splits = distributeContribution(
      [category('acoes', 0, 60), category('fiis', 0, 40)],
      1000
    )

    expect(amounts(splits)).toEqual({ acoes: 600, fiis: 400 })
  })

  it('sends everything to the category below its target', () => {
    // Depois do aporte: total 10.000, meta de 5.000 em cada
    const splits = distributeContribution(
      [category('acoes', 5000, 50), category('fiis', 4000, 50)],
      1000
    )

    expect(amounts(splits)).toEqual({ acoes: 0, fiis: 1000 })
    expect(splits.map((item) => item.resultingPercentage)).toEqual([50, 50])
  })

  it('shares by what is missing when the amount does not cover it all', () => {
    // Total 1.200: faltam 300 em ações e 100 em FIIs, para 200 de aporte
    const splits = distributeContribution(
      [
        category('acoes', 300, 50),
        category('fiis', 200, 25),
        category('fixa', 500, 25)
      ],
      200
    )

    expect(amounts(splits)).toEqual({ acoes: 150, fiis: 50, fixa: 0 })
  })

  it('never suggests selling a category above its target', () => {
    const splits = distributeContribution(
      [category('acoes', 9000, 50), category('fiis', 1000, 50)],
      500
    )

    expect(amounts(splits)).toEqual({ acoes: 0, fiis: 500 })
  })

  it('counts categories without a target only in the total', () => {
    // Total 2.000: a meta de 50% é 1.000
    const splits = distributeContribution(
      [
        category('acoes', 500, 50),
        category('fiis', 500, 50),
        category('cripto', 500, null)
      ],
      500
    )

    expect(amounts(splits)).toEqual({ acoes: 250, fiis: 250 })
    expect(splits[0].resultingPercentage).toBe(37.5)
  })

  it('splits what is left over when the targets do not add up to 100%', () => {
    // As metas pedem 300 + 200; os outros 500 seguem 3 para 2
    const splits = distributeContribution(
      [category('acoes', 0, 30), category('fiis', 0, 20)],
      1000
    )

    expect(amounts(splits)).toEqual({ acoes: 600, fiis: 400 })
  })

  it.each([0, -100])('returns nothing for an amount of %d', (amount) => {
    expect(distributeContribution([category('acoes', 0, 100)], amount)).toEqual(
      []
    )
  })

  it('returns nothing when no category has a target', () => {
    expect(
      distributeContribution(
        [category('acoes', 100, null), category('fiis', 100, 0)],
        1000
      )
    ).toEqual([])
  })

  it('gives the leftover cent to a single category', () => {
    const splits = distributeContribution(
      [
        category('a', 0, 100 / 3),
        category('b', 0, 100 / 3),
        category('c', 0, 100 / 3)
      ],
      100
    )

    expect(splits.map((item) => item.amount)).toEqual([33.34, 33.33, 33.33])
  })

  it('does not go negative when there are fewer cents than categories', () => {
    const splits = distributeContribution(
      ['a', 'b', 'c', 'd'].map((id) => category(id, 0, 25)),
      0.02
    )

    expect(splits.map((item) => item.amount)).toEqual([0.01, 0.01, 0, 0])
  })

  it('always adds up to the amount, with no negative portion', () => {
    // Sequência fixa de números "aleatórios", para o teste ser repetível
    let seed = 42
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    }

    for (let round = 0; round < 5000; round++) {
      const allocations = Array.from(
        { length: 1 + Math.floor(random() * 6) },
        (_, index) =>
          category(
            String(index),
            Math.round(random() * 10_000_000) / 100,
            1 + Math.floor(random() * 40)
          )
      )
      const cents = 1 + Math.floor(random() * 2_000_000)
      const splits = distributeContribution(allocations, cents / 100)

      expect(totalInCents(splits)).toBe(cents)
      expect(Math.min(...splits.map((item) => item.amount))).toBeGreaterThan(
        -0.001
      )
    }
  })
})
