import { useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'

import { useAssets } from '@/features/assets/hooks/use-assets'
import { useCategories } from '@/features/categories/hooks/use-category'
import { useDividendsSummary } from '@/features/dividends/hooks/use-dividends'
import { getCurrencyQuote } from '@/infrastructure/services/external/get-currency'

import {
  buildCategoryChartData,
  buildCurrencyChartData,
  buildMainChartData,
  buildTypeChartData
} from '../utils/build-chart-data'
import { buildDashboardData } from '../utils/build-dashboard-data'
import {
  buildMultiYearChartData,
  type ChartPeriod,
  calculateCurrentMonthEstimate,
  withCurrentMonthEstimate
} from '../utils/build-patrimony-series'
import {
  buildWealthBridge,
  withWealthDecomposition
} from '../utils/build-wealth-decomposition'
import { calculateDashboardStats } from '../utils/calculate-dashboard-stats'
import { calculateNetWorthBreakdown } from '../utils/patrimony-items'
import {
  findReferenceMonth,
  withoutPartialMonths
} from '../utils/reference-month'
import { useBudgets } from './use-budget'
import { usePatrimonyItems } from './use-patrimony-items'

const EMPTY_PATRIMONY_SUMMARY = {
  totalPhysicalAssets: 0,
  totalLiabilities: 0,
  netPhysicalBalance: 0
}

export function useDashboard(year: number, period: ChartPeriod = 'year') {
  const { data: budgets = [], isLoading: isLoadingBudgets } = useBudgets({
    year
  })
  const { data: categories = [], isLoading: isLoadingCategories } =
    useCategories({ year })

  // Histórico completo: mês de referência, série multi-anual e prévia do mês
  const { data: allBudgets = [], isLoading: isLoadingAllBudgets } = useBudgets()
  const { data: allCategories = [] } = useCategories()

  const isLoading =
    isLoadingCategories || isLoadingBudgets || isLoadingAllBudgets

  // Meses ainda sendo fechados (parte das categorias registrada) ficam fora
  // dos totais: o patrimônio atual é o do último mês completo
  const { reference, partialMonths } = useMemo(
    () => findReferenceMonth(allBudgets),
    [allBudgets]
  )

  const closedBudgets = useMemo(
    () => withoutPartialMonths(budgets, partialMonths),
    [budgets, partialMonths]
  )

  const closedAllBudgets = useMemo(
    () => withoutPartialMonths(allBudgets, partialMonths),
    [allBudgets, partialMonths]
  )

  const dashboardData = useMemo(
    () => (isLoading ? [] : buildDashboardData(categories, budgets)),
    [categories, budgets, isLoading]
  )

  const closedData = useMemo(
    () => (isLoading ? [] : buildDashboardData(categories, closedBudgets)),
    [categories, closedBudgets, isLoading]
  )

  // Proventos do ano pelos lançamentos (mesma fonte da página de Proventos)
  const { data: dividendsSummary } = useDividendsSummary(year)

  const stats = useMemo(() => {
    const base = calculateDashboardStats(closedData, categories, budgets)

    return dividendsSummary
      ? { ...base, totalDividends: dividendsSummary.totalYear }
      : base
  }, [closedData, categories, budgets, dividendsSummary])

  const categoryChartData = useMemo(
    () => buildCategoryChartData(closedData, categories),
    [closedData, categories]
  )

  const typeChartData = useMemo(
    () => buildTypeChartData(closedData, categories),
    [closedData, categories]
  )

  const currencyChartData = useMemo(
    () => buildCurrencyChartData(closedData, categories),
    [closedData, categories]
  )
  const { data: activeAssets = [] } = useAssets({ status: 'ACTIVE' })

  const foreignCurrencies = useMemo(
    () =>
      Array.from(
        new Set(
          allCategories
            .map((category) => category.currency)
            .filter((currency) => currency !== 'BRL')
        )
      ).sort(),
    [allCategories]
  )

  const quoteResults = useQueries({
    queries: foreignCurrencies.map((currency) => ({
      queryKey: ['currency-quote', currency],
      queryFn: () => getCurrencyQuote(currency),
      staleTime: 5 * 60 * 1000
    }))
  })

  const quotesKey = quoteResults
    .map((result) => result.data?.bid ?? '')
    .join('|')

  // biome-ignore lint/correctness/useExhaustiveDependencies: quotesKey resume as cotações
  const rates = useMemo(() => {
    const result: Record<string, number | undefined> = {}
    foreignCurrencies.forEach((currency, index) => {
      const bid = Number.parseFloat(quoteResults[index]?.data?.bid ?? '')
      if (Number.isFinite(bid) && bid > 0) result[currency] = bid
    })
    return result
  }, [foreignCurrencies, quotesKey])

  const decomposedRows = useMemo(() => {
    const rows =
      period === 'year'
        ? buildMainChartData(closedData, year)
        : buildMultiYearChartData(closedAllBudgets, period)

    return withWealthDecomposition(rows, closedAllBudgets)
  }, [period, closedData, year, closedAllBudgets])

  const mainChartData = useMemo(() => {
    const estimate = calculateCurrentMonthEstimate({
      categories: allCategories,
      budgets: closedAllBudgets,
      assets: activeAssets,
      rates
    })

    return withCurrentMonthEstimate(decomposedRows, estimate)
  }, [decomposedRows, closedAllBudgets, allCategories, activeAssets, rates])

  const wealthBridge = useMemo(
    () => buildWealthBridge(decomposedRows),
    [decomposedRows]
  )

  const { data: patrimonyData } = usePatrimonyItems()
  const patrimonyItems = patrimonyData?.items ?? []
  const patrimonySummary = patrimonyData?.summary ?? EMPTY_PATRIMONY_SUMMARY

  const netWorthBreakdown = useMemo(
    () => calculateNetWorthBreakdown(stats.total, patrimonySummary),
    [stats.total, patrimonySummary]
  )

  return {
    isLoading,
    categories,
    dashboardData,
    reference,
    partialMonths,
    stats,
    categoryChartData,
    typeChartData,
    currencyChartData,
    mainChartData,
    wealthBridge,
    patrimonyItems,
    patrimonySummary,
    netWorthBreakdown
  }
}
