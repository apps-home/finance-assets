import type { ProfitHistory } from '@/core/http/external/fundamentals/profit-history.gateway'

export interface EarningsQuality {
  /** Exercício usado em `payoutRatio` e `cashConversion` */
  earningsYear: number | null
  /** Proventos pagos / lucro líquido, em % */
  payoutRatio: number | null
  /** Fluxo de caixa livre / lucro líquido, em % */
  cashConversion: number | null
  /** Peso do melhor trimestre no lucro dos últimos 4, em % */
  profitConcentration: number | null
  /** Trimestre de `profitConcentration` (ex.: 2T26) */
  profitConcentrationQuarter: string | null
}

/** Acima disso o lucro é pequeno demais para a razão dizer alguma coisa */
export const MAX_MEANINGFUL_RATIO = 1_000

const QUARTERS = 4

/**
 * De onde vem o lucro e para onde ele vai. Payout e conversão em caixa usam o
 * último exercício com lucro; a concentração usa os últimos 4 trimestres.
 */
export function calcEarningsQuality(history: ProfitHistory): EarningsQuality {
  const latest = history.annualNetIncome.reduce<
    ProfitHistory['annualNetIncome'][number] | null
  >((last, item) => (!last || item.year > last.year ? item : last), null)

  const ratioOf = (series: ProfitHistory['annualFreeCashFlow']) => {
    const amount = series.find((item) => item.year === latest?.year)?.amount

    // O Yahoo mostra 0 quando não tem o dado (ex.: proventos da Cemig)
    if (!latest || latest.netIncome <= 0 || !amount) {
      return null
    }

    const ratio = (amount / latest.netIncome) * 100

    return Math.abs(ratio) > MAX_MEANINGFUL_RATIO ? null : round(ratio)
  }

  const payoutRatio = ratioOf(history.annualDividendsPaid)
  const cashConversion = ratioOf(history.annualFreeCashFlow)

  return {
    earningsYear:
      payoutRatio === null && cashConversion === null
        ? null
        : (latest?.year ?? null),
    payoutRatio,
    cashConversion,
    ...calcConcentration(history.quarterlyNetIncome)
  }
}

function calcConcentration(
  series: ProfitHistory['quarterlyNetIncome']
): Pick<EarningsQuality, 'profitConcentration' | 'profitConcentrationQuarter'> {
  const last = [...series]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-QUARTERS)
  const total = last.reduce((sum, item) => sum + item.netIncome, 0)

  // Sem 4 trimestres seguidos a soma não é o lucro de 12 meses
  if (
    last.length < QUARTERS ||
    monthIndex(last[QUARTERS - 1].date) - monthIndex(last[0].date) !== 9 ||
    total <= 0
  ) {
    return { profitConcentration: null, profitConcentrationQuarter: null }
  }

  const best = last.reduce((top, item) =>
    item.netIncome > top.netIncome ? item : top
  )

  return {
    profitConcentration: round(
      Math.min((best.netIncome / total) * 100, MAX_MEANINGFUL_RATIO)
    ),
    profitConcentrationQuarter: quarterLabel(best.date)
  }
}

function monthIndex(date: string): number {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7))
}

/** "2026-06-30" → "2T26" */
function quarterLabel(date: string): string {
  return `${Math.ceil(Number(date.slice(5, 7)) / 3)}T${date.slice(2, 4)}`
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
