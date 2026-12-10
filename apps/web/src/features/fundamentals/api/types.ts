export type ScreeningIndicatorKey =
  | 'dividendYield'
  | 'priceEarnings'
  | 'returnOnEquity'
  | 'netMargin'
  | 'netDebtToEbit'
  | 'profitCagr'

export type IndicatorStatus = 'PASS' | 'FAIL' | 'MISSING'

export type ScreeningVerdict = 'APPROVED' | 'PARTIAL' | 'REJECTED' | 'NO_DATA'

export interface IndicatorResult {
  key: ScreeningIndicatorKey
  label: string
  rule: string
  value: number | null
  status: IndicatorStatus
  /** Complemento do valor (ex.: "em 3 anos" no CAGR do lucro) */
  note: string | null
  /** Valor que passa no filtro mas merece conferência */
  warning: string | null
}

export interface StockScreening {
  indicators: IndicatorResult[]
  avgDailyLiquidity: number | null
  liquidityOk: boolean | null
  passed: number
  evaluated: number
  warnings: number
  total: number
  verdict: ScreeningVerdict
}

export type ComplementaryIndicatorKey =
  | 'priceToBook'
  | 'evToEbitda'
  | 'returnOnInvestedCapital'
  | 'revenueGrowth'
  | 'currentRatio'
  | 'payoutRatio'
  | 'cashConversion'
  | 'profitConcentration'

/** Informação além dos 6 filtros: não aprova, não reprova e não conta na nota */
export interface ComplementaryIndicator {
  key: ComplementaryIndicatorKey
  label: string
  description: string
  unit: 'PERCENT' | 'MULTIPLE'
  value: number | null
  note: string | null
  warning: string | null
}

export interface StockAnalysis {
  ticker: string
  companyName: string | null
  price: number | null
  fetchedAt: string
  screening: StockScreening
  /** Ausente enquanto a API estiver numa versão anterior */
  complementary?: ComplementaryIndicator[]
}

export type PortfolioAnalysisSource = 'ASSET' | 'WISHLIST'

export interface PortfolioAnalysisItem {
  source: PortfolioAnalysisSource
  id: string
  ticker: string
  name: string
  categoryId: string
  analysis: StockAnalysis | null
}

export interface PortfolioAnalysis {
  fetchedAt: string | null
  items: PortfolioAnalysisItem[]
}

export interface ScreenerParams {
  search?: string
  minPassed?: number
  minLiquidity?: number
}

export interface ScreenerItem extends StockAnalysis {
  inPortfolio: boolean
  inWishlist: boolean
}

export interface Screener {
  fetchedAt: string | null
  minLiquidity: number
  items: ScreenerItem[]
}

export type StockInsightStatus = 'PENDING' | 'DONE' | 'FAILED'

export interface StockInsightResult {
  businessSummary: string
  strengths: string[]
  risks: string[]
  filterNotes: { key: ScreeningIndicatorKey; comment: string }[]
  news: { title: string; url: string; date?: string; takeaway: string }[]
  questions: string[]
}

export interface StockInsight {
  id: string
  ticker: string
  status: StockInsightStatus
  result: StockInsightResult | null
  error: string | null
  requestedAt: string
  completedAt: string | null
  expiresAt: string | null
}

/** Análise qualitativa de um ticker (IA): pronta, em andamento e última falha */
export interface StockInsightState {
  ticker: string
  /** `false` quando o agente de IA não está configurado no servidor */
  enabled?: boolean
  done: StockInsight | null
  pending: StockInsight | null
  failed: StockInsight | null
}
