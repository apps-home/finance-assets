import { describe, expect, it } from 'vitest'

import {
  estimateContribution,
  fillEstimatedContributions,
  type RecordWithOptionalContribution
} from './estimated-contribution'
import { calcModifiedDietz } from './performance-calculator'

function record(
  month: number,
  amount: number,
  extra: Partial<RecordWithOptionalContribution> = {}
): RecordWithOptionalContribution {
  return {
    categoryId: 'a',
    year: 2026,
    month,
    amount,
    contribution: null,
    dividends: 0,
    estimable: true,
    ...extra
  }
}

const cdi = new Map([[2026 * 12 + 1, 1]])

describe('estimateContribution', () => {
  it('faz o retorno do mês ser igual ao benchmark', () => {
    const input = { startValue: 1000, endValue: 1800, dividends: 5 }
    const contribution = estimateContribution({ ...input, benchmarkPct: 1 })

    expect(calcModifiedDietz({ ...input, contribution })).toBeCloseTo(1)
  })

  it('devolve resgate quando o saldo cai', () => {
    expect(
      estimateContribution({
        startValue: 1000,
        endValue: 500,
        dividends: 0,
        benchmarkPct: 1
      })
    ).toBeLessThan(-500)
  })
})

describe('fillEstimatedContributions', () => {
  it('estima o aporte vazio ou zerado', () => {
    for (const contribution of [null, 0]) {
      const [, filled] = fillEstimatedContributions(
        [record(1, 1000), record(2, 1010, { contribution })],
        cdi
      )

      expect(filled.contribution).toBeCloseTo(0)
    }
  })

  it('mantém o aporte informado', () => {
    const [, filled] = fillEstimatedContributions(
      [record(1, 1000), record(2, 1500, { contribution: 300 })],
      cdi
    )

    expect(filled.contribution).toBe(300)
  })

  it('não estima sem benchmark, sem saldo anterior ou fora das categorias estimáveis', () => {
    const filled = fillEstimatedContributions(
      [
        record(1, 1000),
        record(2, 1500, { estimable: false }),
        record(3, 2000),
        record(5, 0, { categoryId: 'b' }),
        record(6, 900, { categoryId: 'b' })
      ],
      new Map([...cdi, [2026 * 12 + 5, 1]])
    )

    expect(filled.map((item) => item.contribution)).toEqual([0, 0, 0, 0, 0])
  })
})
