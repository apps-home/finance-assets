/** Dados de mercado de uma empresa listada nos EUA (valores em USD) */
export interface UsMarketQuote {
  /** Símbolo com ponto na classe (ex.: BRK.B) */
  ticker: string
  companyName: string | null
  price: number | null
  marketCap: number | null
  country: string | null
  sector: string | null
}

export abstract class UsQuotesGateway {
  /** Todas as ações dos EUA de uma vez; `null` quando o provider falha */
  abstract fetchAll(): Promise<UsMarketQuote[] | null>
}
