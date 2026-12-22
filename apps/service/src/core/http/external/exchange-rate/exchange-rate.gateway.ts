export interface ExchangeRate {
  /** Dia em UTC 00:00 */
  date: Date
  /** Reais por dólar */
  rate: number
}

export abstract class ExchangeRateGateway {
  /**
   * Dólar oficial (PTAX de venda) de cada dia útil do ano, com os últimos dias
   * do ano anterior para cobrir o feriado de 1º de janeiro. Devolve `null`
   * quando o provider falha.
   */
  abstract getUsdRates(year: number): Promise<ExchangeRate[] | null>
}
