import type {
  FinancialPoint,
  UsFinancials,
  UsSeriesName
} from '@/core/http/external/fundamentals/us-financials.gateway'

import { calcEarningsQuality, type EarningsQuality } from './earnings-quality'
import { calcProfitCagr } from './profit-cagr'

/** O que vem do balanço; o que depende do preço é calculado na leitura */
export interface UsRatios extends EarningsQuality {
  reportCurrency: string | null
  /** Valores de 12 meses (e patrimônio atual) em USD */
  netIncome: number | null
  dividendsPaid: number | null
  /** Dividendos + recompras − emissões (negativo = emissão líquida) */
  shareholderReturn: number | null
  freeCashFlow: number | null
  equity: number | null
  /** Exercício usado quando falta o dado de 12 meses */
  netIncomeYear: number | null
  shareholderReturnYear: number | null
  netDebtToEbitYear: number | null
  returnOnEquity: number | null
  netMargin: number | null
  netDebtToEbit: number | null
  returnOnInvestedCapital: number | null
  profitCagr: number | null
  profitCagrYears: number | null
}

/** Dados de 12 meses e trimestrais mais velhos que isso são ignorados */
const MAX_RECENT_AGE_MONTHS = 18
const MAX_ANNUAL_AGE_MONTHS = 30

/** Razões acima disso (em %) vêm de uma base quase zero */
const MAX_RATIO = 100_000

type Series = UsFinancials['series']

interface Picked extends FinancialPoint {
  /** `null` quando é o dado de 12 meses ou do último trimestre */
  year: number | null
}

/** Moedas diferentes do dólar presentes no balanço */
export function currenciesOf(series: Series): string[] {
  const currencies = Object.values(series).flatMap((points) =>
    points.map((point) => point.currency)
  )

  return [...new Set(currencies)].filter((currency) => currency !== 'USD')
}

/**
 * Indicadores a partir das séries do Yahoo. `usdRates` converte os valores em
 * dinheiro; razões dentro do mesmo balanço não precisam de câmbio.
 */
export function calcUsRatios(
  series: Series,
  usdRates: ReadonlyMap<string, number>,
  now = new Date()
): UsRatios {
  const recent = (name: UsSeriesName) =>
    latestOf(series[name], now, MAX_RECENT_AGE_MONTHS)

  const annual = (name: UsSeriesName) =>
    latestOf(series[name], now, MAX_ANNUAL_AGE_MONTHS)

  /** Dado de 12 meses (ou trimestre); sem ele, o do último exercício */
  function pick(current: UsSeriesName, yearly: UsSeriesName): Picked | null {
    const point = recent(current)

    if (point) {
      return { ...point, year: null }
    }

    const fallback = annual(yearly)

    return fallback
      ? { ...fallback, year: Number(fallback.date.slice(0, 4)) }
      : null
  }

  function toUsd(amount: number, currency: string): number | null {
    const rate = currency === 'USD' ? 1 : usdRates.get(currency)

    return rate ? round(amount * rate) : null
  }

  const usd = (point: Picked | null) =>
    point ? toUsd(point.amount, point.currency) : null

  const netIncome = pick('trailingNetIncome', 'annualNetIncome')
  const ebit = pick('trailingEBIT', 'annualEBIT')
  const freeCashFlow = pick('trailingFreeCashFlow', 'annualFreeCashFlow')
  const equity = pick('quarterlyStockholdersEquity', 'annualStockholdersEquity')
  const debt = pick('quarterlyTotalDebt', 'annualTotalDebt')
  const cash = pick(
    'quarterlyCashAndCashEquivalents',
    'annualCashAndCashEquivalents'
  )
  const dividends = pick('trailingCashDividendsPaid', 'annualCashDividendsPaid')
  const issuance = pick(
    'trailingNetCommonStockIssuance',
    'annualNetCommonStockIssuance'
  )

  // Receita do mesmo período do lucro
  const revenue = netIncome
    ? series[
        netIncome.year === null
          ? 'trailingOperatingRevenue'
          : 'annualOperatingRevenue'
      ].find((point) => point.date === netIncome.date)
    : undefined

  // As saídas de caixa vêm negativas
  const paid = dividends ? Math.abs(dividends.amount) : 0
  const returned = dividends || issuance
  const shareholderReturn = returned
    ? toUsd(paid - (issuance?.amount ?? 0), returned.currency)
    : null

  const investedCapital = annual('annualInvestedCapital')

  const annualNetIncome = series.annualNetIncome.map((point) => ({
    year: Number(point.date.slice(0, 4)),
    netIncome: point.amount
  }))
  const annualAmounts = (name: UsSeriesName) =>
    series[name].map((point) => ({
      year: Number(point.date.slice(0, 4)),
      amount: point.amount
    }))

  const cagr = annual('annualNetIncome')
    ? calcProfitCagr(annualNetIncome)
    : null

  return {
    reportCurrency: netIncome?.currency ?? equity?.currency ?? null,
    netIncome: usd(netIncome),
    dividendsPaid: returned ? toUsd(paid, returned.currency) : null,
    shareholderReturn,
    freeCashFlow: usd(freeCashFlow),
    equity: usd(equity),
    netIncomeYear: netIncome?.year ?? null,
    shareholderReturnYear: dividends?.year ?? issuance?.year ?? null,
    netDebtToEbitYear: ebit?.year ?? null,
    // Com patrimônio negativo o ROE não faz sentido
    returnOnEquity:
      netIncome && equity && equity.amount > 0
        ? percent(netIncome.amount, equity.amount)
        : null,
    netMargin:
      netIncome && revenue && revenue.amount > 0
        ? percent(netIncome.amount, revenue.amount)
        : null,
    netDebtToEbit:
      debt && cash && ebit && ebit.amount > 0
        ? round((debt.amount - cash.amount) / ebit.amount)
        : null,
    returnOnInvestedCapital:
      ebit && investedCapital && investedCapital.amount > 0
        ? percent(ebit.amount, investedCapital.amount)
        : null,
    profitCagr: cagr?.cagr ?? null,
    profitCagrYears: cagr?.years ?? null,
    ...calcEarningsQuality({
      annualNetIncome,
      annualFreeCashFlow: annualAmounts('annualFreeCashFlow'),
      annualDividendsPaid: annualAmounts('annualCashDividendsPaid').map(
        ({ year, amount }) => ({ year, amount: Math.abs(amount) })
      ),
      quarterlyNetIncome: series.quarterlyNetIncome.map((point) => ({
        date: point.date,
        netIncome: point.amount
      }))
    })
  }
}

function latestOf(
  points: FinancialPoint[],
  now: Date,
  maxAgeMonths: number
): FinancialPoint | null {
  const last = points.at(-1)

  if (!last) {
    return null
  }

  const limit = new Date(now)
  limit.setUTCMonth(limit.getUTCMonth() - maxAgeMonths)

  return last.date >= limit.toISOString().slice(0, 10) ? last : null
}

function percent(part: number, whole: number): number | null {
  const value = (part / whole) * 100

  return Math.abs(value) > MAX_RATIO ? null : round(value)
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
