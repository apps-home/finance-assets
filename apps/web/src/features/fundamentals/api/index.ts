import { apiClient } from '@/infrastructure/services/api-client'

import type {
  FiiAnalysis,
  FiiPortfolioAnalysis,
  FiiScreener,
  FiiScreenerParams,
  PortfolioAnalysis,
  Screener,
  ScreenerParams,
  StockAnalysis,
  StockInsightState,
  UsPortfolioAnalysis,
  UsStockAnalysis
} from './types'

const BASE_URL = '/fundamentals'

/**
 * Ticker sem dados (404) é um resultado normal aqui: vira `null`, sem passar
 * pelo redirecionamento para /not-found do apiClient.
 */
async function getOrNull<T>(url: string): Promise<T | null> {
  const response = await apiClient.get<T>(url, {
    validateStatus: (status) =>
      (status >= 200 && status < 300) || status === 404
  })

  return response.status === 404 ? null : response.data
}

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

export function getStockAnalysis(
  ticker: string
): Promise<StockAnalysis | null> {
  return getOrNull(`${BASE_URL}/${encodeURIComponent(ticker)}`)
}

/** FIIs da carteira e da wishlist com os filtros de FIIs */
export async function getFiiPortfolioAnalysis(): Promise<FiiPortfolioAnalysis> {
  const response = await apiClient.get<FiiPortfolioAnalysis>(
    `${BASE_URL}/fiis/portfolio`
  )
  return response.data
}

/** Ranking dos FIIs da B3 pelos filtros aprovados */
export async function getFiiScreener(
  params?: FiiScreenerParams
): Promise<FiiScreener> {
  const response = await apiClient.get<FiiScreener>(
    `${BASE_URL}/fiis/screener`,
    { params }
  )
  return response.data
}

export function getFiiAnalysis(ticker: string): Promise<FiiAnalysis | null> {
  return getOrNull(`${BASE_URL}/fiis/${encodeURIComponent(ticker)}`)
}

/** Ações US da carteira e da wishlist com os filtros dos EUA */
export async function getUsPortfolioAnalysis(): Promise<UsPortfolioAnalysis> {
  const response = await apiClient.get<UsPortfolioAnalysis>(
    `${BASE_URL}/us/portfolio`
  )
  return response.data
}

export function getUsStockAnalysis(
  ticker: string
): Promise<UsStockAnalysis | null> {
  return getOrNull(`${BASE_URL}/us/${encodeURIComponent(ticker)}`)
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
