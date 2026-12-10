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
  /** P/VP */
  priceToBook: number | null
  evToEbitda: number | null
  /** ROIC em % */
  returnOnInvestedCapital: number | null
  /** Ativo circulante / passivo circulante */
  currentRatio: number | null
  /** Crescimento anual da receita nos últimos 5 anos, em % */
  revenueGrowth: number | null
}

export abstract class FundamentalsDataGateway {
  /** Todas as ações da B3 de uma vez; `null` quando o provider falha */
  abstract fetchAll(): Promise<MarketFundamentalsData[] | null>
}
