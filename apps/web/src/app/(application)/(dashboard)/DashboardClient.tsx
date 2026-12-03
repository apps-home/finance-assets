'use client'

import { Badge } from '@lib/ui/components/badge'
import { Button, buttonVariants } from '@lib/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@lib/ui/components/dropdown-menu'
import { Skeleton } from '@lib/ui/components/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@lib/ui/components/tabs'
import { cn } from '@lib/ui/lib/utils'
import {
  ArrowUpRightFromSquare,
  CalendarCheck,
  CalendarClock,
  ChevronDown,
  Coins,
  Landmark,
  Sparkles,
  TrendingUp,
  Wallet
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { useAvailableYears } from '@/features/categories/hooks/use-competence'
import type { PatrimonyScope } from '@/features/dashboard/api/types'
import { CategoryBreakdown } from '@/features/dashboard/components/CategoryBreakdown'
import { FinancialChart } from '@/features/dashboard/components/FinancialChart'
import { FinancialTable } from '@/features/dashboard/components/FinancialTable'
import { InsightsDialog } from '@/features/dashboard/components/InsightsDialog'
import { MonthClosingDialog } from '@/features/dashboard/components/MonthClosingDialog'
import { PatrimonyItemsSection } from '@/features/dashboard/components/PatrimonyItemsSection'
import { PatrimonyMilestoneBanner } from '@/features/dashboard/components/PatrimonyMilestoneBanner'
import { StatCard } from '@/features/dashboard/components/StatCard'
import { useSaveBudget } from '@/features/dashboard/hooks/use-budget'
import { useDashboard } from '@/features/dashboard/hooks/use-dashboard'
import type { ChartPeriod } from '@/features/dashboard/utils/build-patrimony-series'
import { MONTH_NAMES } from '@/shared/utils/month-names'

export default function DashboardPageClient() {
  const [selectedYear, setSelectedYear] = useState(
    String(new Date().getFullYear())
  )
  const [insightsOpen, setInsightsOpen] = useState(false)
  const [insightsMode, setInsightsMode] = useState<'month' | 'year'>('month')
  const [closingOpen, setClosingOpen] = useState(false)
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('year')
  const [patrimonyScope, setPatrimonyScope] =
    useState<PatrimonyScope>('financial')
  const hasInitializedYear = useRef(false)

  const { data: availableYears } = useAvailableYears()

  useEffect(() => {
    if (availableYears?.length && !hasInitializedYear.current) {
      hasInitializedYear.current = true
      const latestYear = Math.max(...availableYears)
      setSelectedYear(String(latestYear))
    }
  }, [availableYears])

  const {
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
  } = useDashboard(parseInt(selectedYear, 10), chartPeriod)

  const isNetWorthScope = patrimonyScope === 'net-worth'

  const { mutateAsync: saveBudget } = useSaveBudget()

  if (isLoading) {
    return <DashboardSkeleton />
  }

  const year = parseInt(selectedYear, 10)
  const latestPartial = partialMonths[partialMonths.length - 1]
  const partialMonthsOfYear = partialMonths
    .filter((partial) => partial.year === year)
    .map((partial) => partial.month)
  const referenceSubtitle = stats.referenceMonth
    ? `Fechamento de ${stats.referenceMonth.toLowerCase()}`
    : ''
  const referenceLabel = reference
    ? `${MONTH_NAMES[reference.month - 1]}${reference.year === year ? '' : ` de ${reference.year}`}`
    : ''

  return (
    <div className="bg-background px-4 pt-4 pb-12 sm:px-6">
      <div className="mx-auto max-w-screen-2xl space-y-6 sm:space-y-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="rounded-xl bg-primary/10 p-2.5 sm:p-3">
              <Wallet className="size-6 text-primary sm:size-8" />
            </div>
            <div>
              <h1 className="font-bold text-2xl text-foreground sm:text-3xl">
                Controle Patrimonial
              </h1>
              <p className="text-muted-foreground">
                Gestão Financeira {selectedYear}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 overflow-x-auto pb-1.5">
            <Tabs
              value={patrimonyScope}
              onValueChange={(value) =>
                setPatrimonyScope(value as PatrimonyScope)
              }
            >
              <TabsList>
                <TabsTrigger
                  value="financial"
                  className="cursor-pointer text-xs"
                >
                  Patrimônio Financeiro (Líquido)
                </TabsTrigger>
                <TabsTrigger
                  value="net-worth"
                  className="cursor-pointer text-xs"
                >
                  Patrimônio Completo (Net Worth)
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Tabs
              value={selectedYear}
              onValueChange={(value) => {
                setSelectedYear(value)
              }}
            >
              <TabsList variant="line" className="gap-5">
                {(availableYears || [])
                  .sort((a, b) => b - a)
                  .map((year) => (
                    <TabsTrigger
                      key={year}
                      value={String(year)}
                      className="cursor-pointer font-semibold text-sm"
                    >
                      {year}
                    </TabsTrigger>
                  ))}
              </TabsList>
            </Tabs>
          </div>
        </div>

        {latestPartial && latestPartial.year === year && (
          <div
            role="status"
            className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <CalendarClock className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="text-foreground">
                <strong>
                  {MONTH_NAMES[latestPartial.month - 1]} está parcial
                </strong>
                : {latestPartial.recorded} de {latestPartial.expected}{' '}
                categorias registradas. Os totais e gráficos usam{' '}
                {referenceLabel}, o último mês completo.
              </p>
            </div>
            {categories.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setClosingOpen(true)}
                className="h-8 shrink-0 gap-2 text-xs"
              >
                <CalendarCheck className="size-3.5 text-primary" />
                Fechar mês
              </Button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title={
              isNetWorthScope
                ? 'Patrimônio Líquido (Net Worth)'
                : 'Patrimônio Total'
            }
            subtitle={
              isNetWorthScope && netWorthBreakdown.grossAssets > 0
                ? `${netWorthBreakdown.liquidSharePct.toFixed(0)}% líquido · ${netWorthBreakdown.immobilizedSharePct.toFixed(0)}% imobilizado`
                : referenceSubtitle
            }
            value={isNetWorthScope ? netWorthBreakdown.netWorth : stats.total}
            icon={Wallet}
            trend={`${stats.growth >= 0 ? '+' : ''}${stats.growth.toFixed(1)}%`}
            trendUp={stats.growth > 0}
          />
          <StatCard
            title="Total em Renda Fixa"
            subtitle={referenceSubtitle}
            value={stats.totalBonds}
            icon={Landmark}
          />
          <StatCard
            title="Total em Renda Variável"
            subtitle={referenceSubtitle}
            value={stats.totalStocks}
            icon={TrendingUp}
          />
          <StatCard
            title="Dividendos Recebidos"
            subtitle={`${selectedYear} · lançamentos de proventos`}
            value={stats.totalDividends}
            icon={Coins}
          />
        </div>

        <PatrimonyMilestoneBanner
          extraNetBalance={
            isNetWorthScope ? patrimonySummary.netPhysicalBalance : 0
          }
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <FinancialChart
            data={mainChartData}
            wealthBridge={wealthBridge}
            period={chartPeriod}
            onPeriodChange={setChartPeriod}
          />
          <CategoryBreakdown
            data={categoryChartData}
            typeData={typeChartData}
            currencyData={currencyChartData}
            subtitle={stats.referenceMonth}
          />
        </div>

        <div className="rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm sm:p-6">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <h2 className="font-semibold text-2xl tracking-tight">
                  Detalhamento Mensal
                </h2>
                <Badge
                  variant="outline"
                  className="font-medium text-muted-foreground text-xs"
                >
                  {selectedYear}
                </Badge>
              </div>
              <p className="text-muted-foreground text-xs">
                {categories.length > 0
                  ? 'Toque ou clique em qualquer célula para editar aportes e dividendos'
                  : `Nenhuma categoria encontrada para ${selectedYear}`}
              </p>
            </div>
            {categories.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setClosingOpen(true)}
                  className="h-9 gap-2 text-xs"
                >
                  <CalendarCheck className="size-3.5 text-primary" />
                  Fechar mês
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger
                    className={cn(
                      buttonVariants({ variant: 'outline', size: 'sm' }),
                      'h-9 gap-2 text-xs'
                    )}
                  >
                    <Sparkles className="size-3.5 text-amber-500" />
                    Gerar Insights
                    <ChevronDown className="size-3 opacity-60" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuItem
                      onClick={() => {
                        setInsightsMode('month')
                        setInsightsOpen(true)
                      }}
                      className="gap-2 text-xs"
                    >
                      <Sparkles className="size-3.5 text-amber-500" />
                      Insights do mês ({stats.referenceMonth || 'Atual'})
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        setInsightsMode('year')
                        setInsightsOpen(true)
                      }}
                      className="gap-2 text-xs"
                    >
                      <Sparkles className="size-3.5 text-amber-500" />
                      Insights do ano ({selectedYear})
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Link href="/categories">
                  <Button variant="default">
                    Criar Categoria
                    <ArrowUpRightFromSquare className="size-4" />
                  </Button>
                </Link>
              </div>
            )}
          </div>
          {categories.length > 0 ? (
            <FinancialTable
              data={dashboardData}
              categories={categories}
              year={year}
              partialMonths={partialMonthsOfYear}
              onSaveCell={async (dto) => {
                await saveBudget(dto)
              }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-4 rounded-xl bg-muted/50 p-4">
                <Wallet className="size-10 text-muted-foreground/60" />
              </div>
              <h3 className="mb-2 font-semibold text-foreground text-lg">
                Sem dados para {selectedYear}
              </h3>
              <p className="mb-6 max-w-sm text-muted-foreground text-sm">
                Você ainda não possui categorias com competência para este ano.
                Crie ou atualize suas categorias para começar a registrar seus
                ativos.
              </p>
              <Link href="/profile?tab=categories">
                <Button variant="default">
                  <ArrowUpRightFromSquare className="size-4" />
                  Gerenciar Categorias
                </Button>
              </Link>
            </div>
          )}
        </div>

        {closingOpen && (
          <MonthClosingDialog
            key={selectedYear}
            open={closingOpen}
            onOpenChange={setClosingOpen}
            year={parseInt(selectedYear, 10)}
            categories={categories}
            data={dashboardData}
          />
        )}

        <PatrimonyItemsSection
          items={patrimonyItems}
          summary={patrimonySummary}
          financialTotal={stats.total}
        />

        <InsightsDialog
          open={insightsOpen}
          onOpenChange={setInsightsOpen}
          mode={insightsMode}
          selectedYear={selectedYear}
          yearlyData={dashboardData}
          financialData={{
            total: stats.total,
            totalBonds: stats.totalBonds,
            totalStocks: stats.totalStocks,
            growth: stats.growth,
            referenceMonth: stats.referenceMonth,
            categories: categoryChartData.map((c) => ({
              name: c.name,
              value: c.value
            }))
          }}
        />
      </div>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Carregando o painel"
      className="bg-background px-4 pt-4 pb-12 sm:px-6"
    >
      <div className="mx-auto max-w-screen-2xl space-y-6 sm:space-y-8">
        <div className="flex items-center gap-3 sm:gap-4">
          <Skeleton className="size-11 rounded-xl sm:size-14" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-4 w-36" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {['total', 'fixed', 'variable', 'dividends'].map((key) => (
            <Skeleton key={key} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-40 rounded-xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    </div>
  )
}
