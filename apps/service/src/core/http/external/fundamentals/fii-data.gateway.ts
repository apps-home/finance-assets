/** Indicadores de um FII da B3 (percentuais em %; `null` = sem dado) */
export interface MarketFiiData {
  ticker: string
  companyName: string | null
  segment: string | null
  price: number | null
  /** FFO de 12 meses / valor de mercado */
  ffoYield: number | null
  dividendYield: number | null
  /** P/VP */
  priceToBook: number | null
  marketCap: number | null
  avgDailyLiquidity: number | null
  propertyCount: number | null
  /** Aluguel anual / valor dos imóveis (`null` = sem receita de aluguel) */
  capRate: number | null
  vacancy: number | null
}

export abstract class FiiDataGateway {
  /** Todos os FIIs da B3 de uma vez; `null` quando o provider falha */
  abstract fetchAll(): Promise<MarketFiiData[] | null>
}
