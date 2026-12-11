import {
  CASH_CONVERSION_WARNING_BELOW,
  type ComplementaryIndicator,
  PROFIT_CONCENTRATION_WARNING_FROM
} from './complementary-indicators'
import {
  type IndicatorResult,
  type IndicatorStatus,
  type Screening,
  summarizeScreening
} from './screen-stock'
import { PROFIT_CAGR_WARNING_ABOVE } from './screening-criteria'
import type { UsStockFundamentalsRecord } from './us-stock-fundamentals.repository'

export type UsIndicatorKey =
  | 'priceEarnings'
  | 'returnOnEquity'
  | 'netMargin'
  | 'netDebtToEbit'
  | 'profitCagr'
  | 'shareholderYield'

export type UsComplementaryKey =
  | 'dividendYield'
  | 'freeCashFlowYield'
  | 'priceToBook'
  | 'returnOnInvestedCapital'
  | 'payoutRatio'
  | 'cashConversion'
  | 'profitConcentration'

export type UsIndicator = IndicatorResult<UsIndicatorKey> & {
  unit: 'PERCENT' | 'MULTIPLE'
}

export type UsComplementaryIndicator = Omit<ComplementaryIndicator, 'key'> & {
  key: UsComplementaryKey
}

/** ROE acima disso costuma vir de patrimônio encolhido por recompras */
export const ROE_WARNING_ABOVE = 60

interface Rule {
  key: UsIndicatorKey
  label: string
  rule: string
  unit: 'PERCENT' | 'MULTIPLE'
  passes: (value: number) => boolean
}

/** Os 6 filtros das ações US (percentuais em %), num lugar só para ajustar */
export const US_SCREENING_RULES: Rule[] = [
  {
    key: 'priceEarnings',
    label: 'P/L',
    rule: 'até 25',
    unit: 'MULTIPLE',
    passes: (value) => value > 0 && value <= 25
  },
  {
    key: 'returnOnEquity',
    label: 'ROE',
    rule: '≥ 15%',
    unit: 'PERCENT',
    passes: (value) => value >= 15
  },
  {
    key: 'netMargin',
    label: 'Margem líquida',
    rule: '≥ 10%',
    unit: 'PERCENT',
    passes: (value) => value >= 10
  },
  {
    key: 'netDebtToEbit',
    label: 'Dív. líquida / EBIT',
    rule: '< 3',
    unit: 'MULTIPLE',
    passes: (value) => value < 3
  },
  {
    key: 'profitCagr',
    label: 'CAGR do lucro',
    rule: '≥ 5%',
    unit: 'PERCENT',
    passes: (value) => value >= 5
  },
  {
    key: 'shareholderYield',
    label: 'Retorno ao acionista',
    rule: '≥ 2%',
    unit: 'PERCENT',
    passes: (value) => value >= 2
  }
]

export function screenUsStock(
  data: UsStockFundamentalsRecord
): Screening<UsIndicator> {
  const values: Record<UsIndicatorKey, number | null> = {
    priceEarnings: ratio(data.marketCap, data.netIncome),
    returnOnEquity: data.returnOnEquity,
    netMargin: data.netMargin,
    netDebtToEbit: data.netDebtToEbit,
    profitCagr: data.profitCagr,
    shareholderYield: yieldOf(data.shareholderReturn, data.marketCap)
  }

  const notes: Partial<Record<UsIndicatorKey, string | null>> = {
    priceEarnings: yearNote(data.netIncomeYear),
    returnOnEquity: yearNote(data.netIncomeYear),
    netMargin: yearNote(data.netIncomeYear),
    netDebtToEbit: yearNote(data.netDebtToEbitYear),
    shareholderYield: yearNote(data.shareholderReturnYear),
    profitCagr: data.profitCagrYears
      ? `em ${data.profitCagrYears} ${data.profitCagrYears === 1 ? 'ano' : 'anos'}`
      : null
  }

  const indicators = US_SCREENING_RULES.map((rule): UsIndicator => {
    const value = values[rule.key]
    const status: IndicatorStatus =
      value === null ? 'MISSING' : rule.passes(value) ? 'PASS' : 'FAIL'

    return {
      key: rule.key,
      label: rule.label,
      rule: rule.rule,
      unit: rule.unit,
      value,
      status,
      note: value === null ? null : (notes[rule.key] ?? null),
      warning: warningOf(rule.key, value, status, data)
    }
  })

  // O piso de liquidez é do ranking, que ainda não existe para os EUA
  return summarizeScreening(indicators, null, 0)
}

export function buildUsComplementaryIndicators(
  data: UsStockFundamentalsRecord
): UsComplementaryIndicator[] {
  const year = data.earningsYear ? `em ${data.earningsYear}` : null
  const isFinancial = isFinancialCompany(data)
  const priceToBook = ratio(data.marketCap, data.equity)
  const cashConversion = isFinancial ? null : data.cashConversion
  const share = data.profitConcentration

  return [
    {
      key: 'dividendYield',
      label: 'Dividend Yield',
      description: 'Dividendos de 12 meses sobre o valor de mercado.',
      unit: 'PERCENT',
      value: yieldOf(data.dividendsPaid, data.marketCap),
      note: null,
      warning: null
    },
    {
      key: 'freeCashFlowYield',
      label: 'Caixa livre / preço',
      description: 'Caixa livre de 12 meses sobre o valor de mercado.',
      unit: 'PERCENT',
      value: isFinancial ? null : yieldOf(data.freeCashFlow, data.marketCap),
      note: null,
      warning: null
    },
    {
      key: 'priceToBook',
      label: 'P/VP',
      description: 'Valor de mercado em relação ao patrimônio líquido.',
      unit: 'MULTIPLE',
      value: priceToBook,
      note: null,
      warning:
        priceToBook !== null && priceToBook < 0
          ? 'Patrimônio líquido negativo: comum depois de muitas recompras, mas confira a dívida'
          : null
    },
    {
      key: 'returnOnInvestedCapital',
      label: 'ROIC',
      description: 'EBIT sobre o capital investido, antes de impostos.',
      unit: 'PERCENT',
      value: data.returnOnInvestedCapital,
      note: null,
      warning: null
    },
    {
      key: 'payoutRatio',
      label: 'Payout',
      description: 'Parte do lucro do ano paga em dividendos.',
      unit: 'PERCENT',
      value: data.payoutRatio,
      note: data.payoutRatio === null ? null : year,
      warning:
        data.payoutRatio !== null && data.payoutRatio > 100
          ? 'Pagou mais dividendos do que lucrou no ano: pode não se sustentar'
          : null
    },
    {
      key: 'cashConversion',
      label: 'Caixa livre / lucro',
      description: 'Quanto do lucro do ano virou caixa livre.',
      unit: 'PERCENT',
      value: cashConversion,
      note: cashConversion === null ? null : year,
      warning:
        cashConversion !== null &&
        cashConversion < CASH_CONVERSION_WARNING_BELOW
          ? 'Pouco do lucro virou caixa livre: comum em fase de investimento, mas confira'
          : null
    },
    {
      key: 'profitConcentration',
      label: 'Maior trimestre',
      description: 'Peso do melhor trimestre no lucro dos últimos 12 meses.',
      unit: 'PERCENT',
      value: share,
      note: data.profitConcentrationQuarter,
      warning:
        share !== null && share >= PROFIT_CONCENTRATION_WARNING_FROM
          ? `O ${data.profitConcentrationQuarter} pesou demais no lucro de 12 meses: pode haver ganho não recorrente`
          : null
    }
  ]
}

function warningOf(
  key: UsIndicatorKey,
  value: number | null,
  status: IndicatorStatus,
  data: UsStockFundamentalsRecord
): string | null {
  if (key === 'returnOnEquity' && data.equity !== null && data.equity < 0) {
    return 'Patrimônio líquido negativo, em geral por recompras: o ROE não se aplica'
  }

  if (value === null) {
    return null
  }

  if (key === 'priceEarnings' && data.sector === 'Real Estate') {
    return 'Setor imobiliário: em REITs a depreciação reduz o lucro e distorce o P/L'
  }

  if (key === 'returnOnEquity' && value > ROE_WARNING_ABOVE) {
    return 'ROE muito alto: o patrimônio pode ter encolhido por recompras'
  }

  if (key === 'profitCagr' && value > PROFIT_CAGR_WARNING_ABOVE) {
    return 'Crescimento sobre uma base de lucro muito baixa: confira o histórico'
  }

  if (
    key === 'shareholderYield' &&
    status === 'PASS' &&
    !isFinancialCompany(data) &&
    data.freeCashFlow !== null &&
    data.shareholderReturn !== null &&
    data.shareholderReturn > data.freeCashFlow
  ) {
    return 'Devolveu mais do que o caixa livre: a diferença saiu de dívida ou do caixa'
  }

  return null
}

/** Banco e seguradora: sem EBIT, e o caixa inclui dinheiro de clientes */
function isFinancialCompany(data: UsStockFundamentalsRecord): boolean {
  return data.sector === 'Finance' && data.netDebtToEbit === null
}

function yearNote(year: number | null): string | null {
  return year ? `em ${year}` : null
}

function ratio(value: number | null, base: number | null): number | null {
  return value === null || !base ? null : round(value / base)
}

function yieldOf(value: number | null, marketCap: number | null) {
  return value === null || !marketCap ? null : round((value / marketCap) * 100)
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
