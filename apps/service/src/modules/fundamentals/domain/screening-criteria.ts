import type { StockFundamentalsRecord } from './stock-fundamentals.repository'

export type ScreeningIndicatorKey = keyof Pick<
  StockFundamentalsRecord,
  | 'dividendYield'
  | 'priceEarnings'
  | 'returnOnEquity'
  | 'netMargin'
  | 'netDebtToEbit'
  | 'profitCagr'
>

export interface ScreeningRule {
  key: ScreeningIndicatorKey
  label: string
  /** Regra em texto, para exibir ao lado do valor */
  rule: string
  passes: (value: number) => boolean
  /**
   * Aviso quando o valor passa no filtro mas provavelmente engana (ex.: DY
   * inflado por um provento extraordinário). `null` = sem aviso.
   */
  warn?: (value: number) => string | null
}

/** DY acima disso costuma vir de proventos extraordinários */
export const DIVIDEND_YIELD_WARNING_ABOVE = 20

/** CAGR acima disso costuma vir de uma base de lucro muito baixa */
export const PROFIT_CAGR_WARNING_ABOVE = 100

/** Liquidez média diária mínima (R$) para a ação entrar no ranking */
export const MIN_AVG_DAILY_LIQUIDITY = 2_500_000

/**
 * Os 6 filtros quantitativos de qualidade (percentuais em %). Ficam num lugar
 * só para serem ajustados sem mexer na avaliação.
 */
export const SCREENING_RULES: ScreeningRule[] = [
  {
    key: 'dividendYield',
    label: 'Dividend Yield',
    rule: '> 6%',
    passes: (value) => value > 6,
    warn: (value) =>
      value > DIVIDEND_YIELD_WARNING_ABOVE
        ? 'DY muito alto: pode incluir proventos extraordinários que não se repetem'
        : null
  },
  {
    key: 'priceEarnings',
    label: 'P/L',
    rule: 'entre 3 e 15',
    passes: (value) => value >= 3 && value <= 15
  },
  {
    key: 'returnOnEquity',
    label: 'ROE',
    rule: '≥ 12%',
    passes: (value) => value >= 12
  },
  {
    key: 'netMargin',
    label: 'Margem líquida',
    rule: '≥ 10%',
    passes: (value) => value >= 10
  },
  {
    key: 'netDebtToEbit',
    label: 'Dív. líquida / EBIT',
    rule: '< 3',
    passes: (value) => value < 3
  },
  {
    key: 'profitCagr',
    label: 'CAGR do lucro',
    rule: '> 0%',
    passes: (value) => value > 0,
    warn: (value) =>
      value > PROFIT_CAGR_WARNING_ABOVE
        ? 'Crescimento sobre uma base de lucro muito baixa: confira o histórico'
        : null
  }
]
