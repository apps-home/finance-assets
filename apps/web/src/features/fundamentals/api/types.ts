export type ScreeningIndicatorKey =
  | 'dividendYield'
  | 'priceEarnings'
  | 'returnOnEquity'
  | 'netMargin'
  | 'netDebtToEbit'
  | 'profitCagr'

export type IndicatorStatus = 'PASS' | 'FAIL' | 'MISSING'

export type ScreeningVerdict = 'APPROVED' | 'PARTIAL' | 'REJECTED' | 'NO_DATA'

export type IndicatorUnit = 'PERCENT' | 'MULTIPLE' | 'MONEY' | 'COUNT'

export interface IndicatorResult<K extends string = ScreeningIndicatorKey> {
  key: K
  label: string
  rule: string
  value: number | null
  status: IndicatorStatus
  /** Complemento do valor (ex.: "em 3 anos" no CAGR do lucro) */
  note: string | null
  /** Valor que passa no filtro mas merece conferência */
  warning: string | null
  /** Só nos FIIs; nas ações o formato sai da chave */
  unit?: IndicatorUnit
}

export interface Screening<K extends string = ScreeningIndicatorKey> {
  indicators: IndicatorResult<K>[]
  avgDailyLiquidity: number | null
  liquidityOk: boolean | null
  passed: number
  evaluated: number
  warnings: number
  total: number
  verdict: ScreeningVerdict
}

export type StockScreening = Screening

export type ComplementaryIndicatorKey =
  | 'priceToBook'
  | 'evToEbitda'
  | 'returnOnInvestedCapital'
  | 'revenueGrowth'
  | 'currentRatio'
  | 'payoutRatio'
  | 'cashConversion'
  | 'profitConcentration'

/** Informação além dos filtros: não aprova, não reprova e não conta na nota */
export interface ComplementaryIndicator<
  K extends string = ComplementaryIndicatorKey
> {
  key: K
  label: string
  description: string
  unit: IndicatorUnit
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

/** `BRICK`: tijolo; `PAPER`: papel, fundo de fundos ou Fiagro; `UNKNOWN`: sem os dados dos imóveis */
export type FiiKind = 'BRICK' | 'PAPER' | 'UNKNOWN'

export type FiiIndicatorKey =
  | 'dividendYield'
  | 'priceToBook'
  | 'incomeCoverage'
  | 'marketCap'
  | 'vacancy'
  | 'propertyCount'

export interface FiiAnalysis {
  ticker: string
  companyName: string | null
  kind: FiiKind
  price: number | null
  fetchedAt: string
  /** 6 filtros para tijolo e 4 para papel (sem vacância e imóveis) */
  screening: Screening<FiiIndicatorKey>
  complementary: ComplementaryIndicator<'ffoYield' | 'capRate'>[]
}

export interface FiiPortfolioAnalysisItem
  extends Omit<PortfolioAnalysisItem, 'analysis'> {
  analysis: FiiAnalysis | null
}

export interface FiiPortfolioAnalysis {
  fetchedAt: string | null
  items: FiiPortfolioAnalysisItem[]
}

export interface FiiScreenerParams {
  search?: string
  kind?: FiiKind
  /** Máximo de filtros não aprovados (reprovados ou sem dado) */
  maxMissed?: number
  minLiquidity?: number
}

export interface FiiScreenerItem extends FiiAnalysis {
  inPortfolio: boolean
  inWishlist: boolean
}

export interface FiiScreener {
  fetchedAt: string | null
  minLiquidity: number
  items: FiiScreenerItem[]
}

export type UsIndicatorKey =
  | 'priceEarnings'
  | 'returnOnEquity'
  | 'netMargin'
  | 'netDebtToEbit'
  | 'profitCagr'
  | 'shareholderYield'

export interface UsStockAnalysis {
  ticker: string
  companyName: string | null
  price: number | null
  fetchedAt: string
  /** ETF não tem lucro nem balanço: os filtros não se aplicam */
  isEtf: boolean
  screening: Screening<UsIndicatorKey>
  complementary: ComplementaryIndicator<string>[]
}

export interface UsPortfolioAnalysisItem
  extends Omit<PortfolioAnalysisItem, 'analysis'> {
  analysis: UsStockAnalysis | null
}

export interface UsPortfolioAnalysis {
  fetchedAt: string | null
  items: UsPortfolioAnalysisItem[]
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
