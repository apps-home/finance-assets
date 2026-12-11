import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'

import { queryClient } from '@/shared/providers/query-client'

import {
  getFiiAnalysis,
  getFiiPortfolioAnalysis,
  getFiiScreener,
  getPortfolioAnalysis,
  getScreener,
  getStockAnalysis,
  getStockInsight,
  getUsPortfolioAnalysis,
  getUsStockAnalysis,
  requestStockInsight
} from '../api'
import type {
  FiiScreenerParams,
  PortfolioAnalysisSource,
  ScreenerParams
} from '../api/types'

export const FUNDAMENTALS_QUERY_KEY = 'fundamentals'

// O snapshot muda uma vez por dia: não precisa refazer a cada montagem
const STALE_TIME_MS = 10 * 60 * 1000

export function usePortfolioAnalysis() {
  return useQuery({
    queryKey: [FUNDAMENTALS_QUERY_KEY, 'portfolio'],
    queryFn: getPortfolioAnalysis,
    // Sem staleTime: ativos e itens da wishlist novos aparecem na próxima montagem
    placeholderData: (prev) => prev
  })
}

export function useScreener(params?: ScreenerParams, enabled = true) {
  return useQuery({
    queryKey: [FUNDAMENTALS_QUERY_KEY, 'screener', params],
    queryFn: () => getScreener(params),
    enabled,
    placeholderData: (prev) => prev,
    staleTime: STALE_TIME_MS
  })
}

export function useStockAnalysis(ticker: string | null | undefined) {
  return useQuery({
    queryKey: [FUNDAMENTALS_QUERY_KEY, 'stock', ticker],
    queryFn: () => getStockAnalysis(ticker as string),
    enabled: !!ticker,
    staleTime: STALE_TIME_MS,
    retry: false
  })
}

/** Análise de um item da carteira/wishlist, lida da análise da carteira */
export function usePortfolioItemAnalysis(
  source: PortfolioAnalysisSource,
  id: string
) {
  const query = usePortfolioAnalysis()

  return query.data?.items.find(
    (item) => item.source === source && item.id === id
  )?.analysis
}

export function useFiiPortfolioAnalysis() {
  return useQuery({
    queryKey: [FUNDAMENTALS_QUERY_KEY, 'fii-portfolio'],
    queryFn: getFiiPortfolioAnalysis,
    placeholderData: (prev) => prev
  })
}

export function useFiiScreener(params?: FiiScreenerParams, enabled = true) {
  return useQuery({
    queryKey: [FUNDAMENTALS_QUERY_KEY, 'fii-screener', params],
    queryFn: () => getFiiScreener(params),
    enabled,
    placeholderData: (prev) => prev,
    staleTime: STALE_TIME_MS
  })
}

export function useFiiAnalysis(ticker: string | null | undefined) {
  return useQuery({
    queryKey: [FUNDAMENTALS_QUERY_KEY, 'fii', ticker],
    queryFn: () => getFiiAnalysis(ticker as string),
    enabled: !!ticker,
    staleTime: STALE_TIME_MS,
    retry: false
  })
}

/** Análise de um FII da carteira/wishlist, lida da análise da carteira */
export function useFiiPortfolioItemAnalysis(
  source: PortfolioAnalysisSource,
  id: string
) {
  const query = useFiiPortfolioAnalysis()

  return query.data?.items.find(
    (item) => item.source === source && item.id === id
  )?.analysis
}

export function useUsPortfolioAnalysis() {
  return useQuery({
    queryKey: [FUNDAMENTALS_QUERY_KEY, 'us-portfolio'],
    queryFn: getUsPortfolioAnalysis,
    placeholderData: (prev) => prev
  })
}

export function useUsStockAnalysis(ticker: string | null | undefined) {
  return useQuery({
    queryKey: [FUNDAMENTALS_QUERY_KEY, 'us', ticker],
    queryFn: () => getUsStockAnalysis(ticker as string),
    enabled: !!ticker,
    staleTime: STALE_TIME_MS,
    retry: false
  })
}

/** Análise de uma ação US da carteira/wishlist, lida da análise da carteira */
export function useUsPortfolioItemAnalysis(
  source: PortfolioAnalysisSource,
  id: string
) {
  const query = useUsPortfolioAnalysis()

  return query.data?.items.find(
    (item) => item.source === source && item.id === id
  )?.analysis
}

// A análise leva alguns minutos: consulta a cada 5 s enquanto estiver rodando
const INSIGHT_POLL_MS = 5_000

function insightQueryKey(ticker: string | null | undefined) {
  return [FUNDAMENTALS_QUERY_KEY, 'insight', ticker]
}

export function useStockInsight(ticker: string | null | undefined) {
  return useQuery({
    queryKey: insightQueryKey(ticker),
    queryFn: () => getStockInsight(ticker as string),
    enabled: !!ticker,
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.pending ? INSIGHT_POLL_MS : false
  })
}

export function useRequestStockInsight() {
  return useMutation({
    mutationFn: ({ ticker, force }: { ticker: string; force?: boolean }) =>
      requestStockInsight(ticker, force),
    onSuccess: (state, { ticker }) => {
      queryClient.setQueryData(insightQueryKey(ticker), (prev: unknown) => ({
        ...(prev as object),
        ...state
      }))

      if (state.pending) {
        toast.success('Análise qualitativa pedida. Leva alguns minutos.')
      }
    },
    onError: (error: any) => {
      const message =
        error.response?.data?.message ||
        error.message ||
        'Erro ao pedir a análise qualitativa'
      toast.error(message)
    }
  })
}
