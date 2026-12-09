/** Indicadores fundamentalistas de uma ação da B3 (percentuais em %) */
export interface MarketFundamentalsData {
  ticker: string
  companyName: string | null
  price: number | null
  dividendYield: number | null
  priceEarnings: number | null
  returnOnEquity: number | null
  netMargin: number | null
  netDebtToEbit: number | null
  avgDailyLiquidity: number | null
}

export abstract class FundamentalsDataGateway {
  /** Todas as ações da B3 de uma vez; `null` quando o provider falha */
  abstract fetchAll(): Promise<MarketFundamentalsData[] | null>
}
