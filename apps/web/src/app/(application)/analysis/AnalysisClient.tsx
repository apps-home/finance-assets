'use client'

import { FilterSelect } from '@lib/ui/components/FilterSelect'
import { Input } from '@lib/ui/components/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@lib/ui/components/sheet'
import { Skeleton } from '@lib/ui/components/skeleton'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from '@lib/ui/components/tabs'
import { ScanSearch, Search } from 'lucide-react'
import { parseAsStringLiteral, useQueryState } from 'nuqs'
import { Activity, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { CategoryType } from '@/features/categories/api/types'
import { useCategories } from '@/features/categories/hooks/use-category'
import type {
  PortfolioAnalysisItem,
  ScreenerItem,
  StockAnalysis
} from '@/features/fundamentals/api/types'
import { AddToWishlistDialog } from '@/features/fundamentals/components/AddToWishlistDialog'
import { PortfolioAnalysisTable } from '@/features/fundamentals/components/PortfolioAnalysisTable'
import { ScreenerTable } from '@/features/fundamentals/components/ScreenerTable'
import { StockAnalysisCard } from '@/features/fundamentals/components/StockAnalysisCard'
import {
  FUNDAMENTALS_QUERY_KEY,
  usePortfolioAnalysis,
  useScreener,
  useStockAnalysis
} from '@/features/fundamentals/hooks/use-fundamentals'
import { formatFetchedAt } from '@/features/fundamentals/utils'
import { useCreateWishlistItem } from '@/features/wishlist/hooks/use-wishlist'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { queryClient } from '@/shared/providers/query-client'

const TABS = ['mine', 'market'] as const

const MIN_PASSED_OPTIONS = [
  { value: '0', label: 'Todas as notas' },
  { value: '6', label: '6/6 filtros' },
  { value: '5', label: '5 ou mais filtros' },
  { value: '4', label: '4 ou mais filtros' },
  { value: '3', label: '3 ou mais filtros' }
]

interface SelectedStock {
  title: string
  subtitle: string
  analysis: StockAnalysis
}

export default function AnalysisClient() {
  const [tab, setTab] = useQueryState(
    'aba',
    parseAsStringLiteral(TABS).withDefault('mine')
  )
  const [search, setSearch] = useQueryState('search', { defaultValue: '' })
  const [minPassed, setMinPassed] = useQueryState('nota', {
    defaultValue: '4'
  })
  const debouncedSearch = useDebouncedValue(search.trim())

  const [selected, setSelected] = useState<SelectedStock | null>(null)
  // Link direto para uma ação (ex.: notificação da análise qualitativa)
  const [linkedTicker, setLinkedTicker] = useQueryState('acao')
  const linked = useStockAnalysis(selected ? null : linkedTicker)
  const shown: SelectedStock | null =
    selected ??
    (linked.data
      ? {
          title: `${linked.data.ticker} · ${linked.data.companyName ?? ''}`,
          subtitle: 'Análise da ação',
          analysis: linked.data
        }
      : null)
  const [pendingTicker, setPendingTicker] = useState<ScreenerItem | null>(null)

  const portfolio = usePortfolioAnalysis()
  const screenerParams = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      minPassed: Number(minPassed) || undefined
    }),
    [debouncedSearch, minPassed]
  )
  const screener = useScreener(screenerParams, tab === 'market')

  const { data: categories = [] } = useCategories()
  const brCategories = categories.filter(
    (category) => category.type === CategoryType.VARIABLE_BR
  )
  const { mutateAsync: createWishlist, isPending: isAdding } =
    useCreateWishlistItem()

  // Melhor nota primeiro; sem análise no fim
  const portfolioItems = useMemo(
    () =>
      [...(portfolio.data?.items ?? [])].sort(
        (a, b) =>
          (b.analysis?.screening.passed ?? -1) -
          (a.analysis?.screening.passed ?? -1)
      ),
    [portfolio.data]
  )

  async function addToWishlist(item: ScreenerItem, categoryId: string) {
    await createWishlist({
      categoryId,
      ticker: item.ticker,
      name: item.companyName ?? item.ticker
    })
    queryClient.invalidateQueries({ queryKey: [FUNDAMENTALS_QUERY_KEY] })
    setPendingTicker(null)
  }

  function handleAddToWishlist(item: ScreenerItem) {
    if (brCategories.length === 0) {
      toast.error('Crie uma categoria de Ações BR para usar a wishlist.')
      return
    }

    if (brCategories.length === 1) {
      void addToWishlist(item, brCategories[0].id)
      return
    }

    setPendingTicker(item)
  }

  function selectPortfolioItem(item: PortfolioAnalysisItem) {
    if (!item.analysis) return

    setSelected({
      title: `${item.ticker} · ${item.name}`,
      subtitle: item.source === 'ASSET' ? 'Na carteira' : 'Na wishlist',
      analysis: item.analysis
    })
  }

  function selectScreenerItem(item: ScreenerItem) {
    setSelected({
      title: `${item.ticker} · ${item.companyName ?? ''}`,
      subtitle: item.inPortfolio
        ? 'Na carteira'
        : item.inWishlist
          ? 'Na wishlist'
          : 'Ação da B3',
      analysis: item
    })
  }

  const fetchedAt =
    tab === 'mine' ? portfolio.data?.fetchedAt : screener.data?.fetchedAt

  return (
    <div
      data-slot="analysis-page"
      className="bg-background px-4 pt-4 pb-12 sm:px-6"
    >
      <div className="mx-auto max-w-screen-2xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-primary/10 p-3">
              <ScanSearch className="size-8 text-primary" />
            </div>
            <div>
              <h1 className="font-bold text-2xl text-foreground sm:text-3xl">
                Análise de Ações
              </h1>
              <p className="text-muted-foreground text-xs">
                6 filtros fundamentalistas: DY &gt; 6%, P/L entre 3 e 15, ROE ≥
                12%, margem líquida ≥ 10%, dívida líquida/EBIT &lt; 3 e lucro
                crescendo (CAGR de até 5 anos)
                {fetchedAt && ` · dados de ${formatFetchedAt(fetchedAt)}`}
              </p>
            </div>
          </div>
        </div>

        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as (typeof TABS)[number])}
        >
          <TabsList>
            <TabsTrigger value="mine" className="cursor-pointer text-xs">
              Minhas ações
            </TabsTrigger>
            <TabsTrigger value="market" className="cursor-pointer text-xs">
              Descobrir (B3)
            </TabsTrigger>
          </TabsList>

          <TabsContent value="mine" keepMounted className="pt-4">
            <Activity mode={tab === 'mine' ? 'visible' : 'hidden'}>
              {portfolio.isLoading ? (
                <Skeleton className="h-96 w-full rounded-xl" />
              ) : portfolioItems.length === 0 ? (
                <EmptyState
                  title="Nenhuma ação BR na carteira ou na wishlist"
                  description="Cadastre ações em uma categoria de Ações BR, ou use a aba Descobrir para encontrar boas candidatas."
                />
              ) : (
                <PortfolioAnalysisTable
                  items={portfolioItems}
                  onSelect={selectPortfolioItem}
                />
              )}
            </Activity>
          </TabsContent>

          <TabsContent value="market" keepMounted className="space-y-4 pt-4">
            <Activity mode={tab === 'market' ? 'visible' : 'hidden'}>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative sm:w-72">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por ticker ou empresa..."
                    className="pl-8 text-xs"
                  />
                </div>
                <FilterSelect
                  value={minPassed}
                  onChange={setMinPassed}
                  options={MIN_PASSED_OPTIONS}
                  className="sm:w-48"
                />
                <span className="text-muted-foreground text-xs sm:ml-auto">
                  Só ações com liquidez média diária ≥ R$ 2,5 mi
                  {screener.data && ` · ${screener.data.items.length} ações`}
                </span>
              </div>

              {screener.isLoading ? (
                <Skeleton className="h-96 w-full rounded-xl" />
              ) : screener.isError ? (
                <EmptyState
                  title="Indicadores indisponíveis"
                  description="Não foi possível carregar os dados do Fundamentus. Tente de novo mais tarde."
                />
              ) : (screener.data?.items.length ?? 0) === 0 ? (
                <EmptyState
                  title="Nenhuma ação encontrada"
                  description="Diminua a nota mínima ou limpe a busca."
                />
              ) : (
                <ScreenerTable
                  items={screener.data?.items ?? []}
                  onSelect={selectScreenerItem}
                  onAddToWishlist={handleAddToWishlist}
                  isAdding={isAdding}
                />
              )}
            </Activity>
          </TabsContent>
        </Tabs>
      </div>

      <Sheet
        open={!!shown}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null)
            void setLinkedTicker(null)
          }
        }}
      >
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 overflow-hidden p-0 data-[side=right]:sm:max-w-md"
        >
          <SheetHeader className="border-border border-b bg-muted/20 p-5">
            <SheetTitle className="font-bold text-foreground text-sm">
              {shown?.title}
            </SheetTitle>
            <SheetDescription className="text-muted-foreground text-xs">
              {shown?.subtitle}
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {shown && <StockAnalysisCard analysis={shown.analysis} />}
          </div>
        </SheetContent>
      </Sheet>

      <AddToWishlistDialog
        ticker={pendingTicker?.ticker ?? null}
        categories={brCategories}
        isPending={isAdding}
        onOpenChange={(open) => {
          if (!open) setPendingTicker(null)
        }}
        onConfirm={(categoryId) => {
          if (pendingTicker) void addToWishlist(pendingTicker, categoryId)
        }}
      />
    </div>
  )
}

function EmptyState({
  title,
  description
}: {
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-border border-dashed py-16 text-center">
      <div className="mb-4 rounded-xl bg-muted/50 p-4">
        <ScanSearch className="size-10 text-muted-foreground/60" />
      </div>
      <h3 className="mb-1.5 font-semibold text-base text-foreground">
        {title}
      </h3>
      <p className="max-w-sm text-muted-foreground text-xs">{description}</p>
    </div>
  )
}
