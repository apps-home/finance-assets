export interface AnnualNetIncome {
  /** Ano do exercício */
  year: number
  /** Lucro líquido do ano (na moeda da empresa) */
  netIncome: number
}

export interface AnnualAmount {
  year: number
  amount: number
}

export interface QuarterlyNetIncome {
  /** Último dia do trimestre (AAAA-MM-DD) */
  date: string
  netIncome: number
}

/** Resultados de uma empresa, do mais antigo para o mais novo */
export interface ProfitHistory {
  annualNetIncome: AnnualNetIncome[]
  annualFreeCashFlow: AnnualAmount[]
  /** Proventos pagos em dinheiro no ano (valor positivo) */
  annualDividendsPaid: AnnualAmount[]
  /** Pode ter trimestres faltando no meio */
  quarterlyNetIncome: QuarterlyNetIncome[]
}

export abstract class ProfitHistoryGateway {
  /**
   * Resultados de uma ação da B3. `null` quando o provider falha; listas
   * vazias quando não há dados.
   */
  abstract fetchProfitHistory(ticker: string): Promise<ProfitHistory | null>
}
