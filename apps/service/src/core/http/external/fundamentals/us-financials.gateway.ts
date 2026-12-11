export const US_FINANCIAL_SERIES = [
  'trailingNetIncome',
  'trailingEBIT',
  'trailingFreeCashFlow',
  'trailingOperatingRevenue',
  'trailingCashDividendsPaid',
  'trailingNetCommonStockIssuance',
  'quarterlyStockholdersEquity',
  'quarterlyTotalDebt',
  'quarterlyCashAndCashEquivalents',
  'quarterlyNetIncome',
  'annualNetIncome',
  'annualEBIT',
  'annualFreeCashFlow',
  'annualOperatingRevenue',
  'annualCashDividendsPaid',
  'annualNetCommonStockIssuance',
  'annualStockholdersEquity',
  'annualTotalDebt',
  'annualCashAndCashEquivalents',
  'annualInvestedCapital'
] as const

export type UsSeriesName = (typeof US_FINANCIAL_SERIES)[number]

export interface FinancialPoint {
  /** Fim do período (AAAA-MM-DD) */
  date: string
  amount: number
  /** Moeda do balanço (ex.: USD, TWD) */
  currency: string
}

export interface UsFinancials {
  /** ETF não tem lucro nem balanço próprios */
  isEtf: boolean
  /** Cada série do mais antigo para o mais novo; vazia = sem dado */
  series: Record<UsSeriesName, FinancialPoint[]>
}

export abstract class UsFinancialsGateway {
  /** Resultados e balanço de uma empresa; `null` quando o provider falha */
  abstract fetchFinancials(ticker: string): Promise<UsFinancials | null>
  /** Quanto vale 1 unidade da moeda em dólar; `null` quando indisponível */
  abstract fetchUsdRate(currency: string): Promise<number | null>
}
