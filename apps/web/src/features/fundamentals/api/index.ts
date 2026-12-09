import { apiClient } from '@/infrastructure/services/api-client'

import type {
  PortfolioAnalysis,
  Screener,
  ScreenerParams,
  StockAnalysis,
  StockInsightState
} from './types'

const BASE_URL = '/fundamentals'

/** Ações BR da carteira e da wishlist com os 6 filtros fundamentalistas */
export async function getPortfolioAnalysis(): Promise<PortfolioAnalysis> {
  const response = await apiClient.get<PortfolioAnalysis>(
    `${BASE_URL}/portfolio`
  )
  return response.data
}

/** Ranking das ações da B3 pelos filtros aprovados */
export async function getScreener(params?: ScreenerParams): Promise<Screener> {
  const response = await apiClient.get<Screener>(`${BASE_URL}/screener`, {
    params
  })
  return response.data
}

export async function getStockAnalysis(ticker: string): Promise<StockAnalysis> {
  const response = await apiClient.get<StockAnalysis>(
    `${BASE_URL}/${encodeURIComponent(ticker)}`
  )
  return response.data
}

/** Análise qualitativa (IA) do ticker: pronta, em andamento e última falha */
export async function getStockInsight(
  ticker: string
): Promise<StockInsightState> {
  const response = await apiClient.get<StockInsightState>(
    `${BASE_URL}/${encodeURIComponent(ticker)}/insight`
  )
  return response.data
}

/** Pede a análise qualitativa; `force` refaz mesmo com uma análise válida */
export async function requestStockInsight(
  ticker: string,
  force = false
): Promise<StockInsightState> {
  const response = await apiClient.post<StockInsightState>(
    `${BASE_URL}/${encodeURIComponent(ticker)}/insight`,
    { force }
  )
  return response.data
}
