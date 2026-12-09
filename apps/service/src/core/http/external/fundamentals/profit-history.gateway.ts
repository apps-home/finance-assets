export interface AnnualNetIncome {
  /** Ano do exercício */
  year: number
  /** Lucro líquido do ano (na moeda da empresa) */
  netIncome: number
}

export abstract class ProfitHistoryGateway {
  /**
   * Lucro líquido anual de uma ação da B3, do mais antigo para o mais novo.
   * `null` quando o provider falha; lista vazia quando não há dados.
   */
  abstract fetchAnnualNetIncome(
    ticker: string
  ): Promise<AnnualNetIncome[] | null>
}
