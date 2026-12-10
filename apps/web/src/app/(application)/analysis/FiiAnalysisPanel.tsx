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
import { Search } from 'lucide-react'
import { parseAsStringLiteral, useQueryState } from 'nuqs'
import { Activity, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { CategoryType } from '@/features/categories/api/types'
import { useCategories } from '@/features/categories/hooks/use-category'
import type {
  FiiAnalysis,
  FiiKind,
  FiiScreenerItem
} from '@/features/fundamentals/api/types'
import { AddToWishlistDialog } from '@/features/fundamentals/components/AddToWishlistDialog'
import { FiiAnalysisCard } from '@/features/fundamentals/components/FiiAnalysisCard'
import {
  FiiAnalysisTable,
  type FiiTableRow
} from '@/features/fundamentals/components/FiiAnalysisTable'
import {
  FUNDAMENTALS_QUERY_KEY,
  useFiiPortfolioAnalysis,
  useFiiScreener
} from '@/features/fundamentals/hooks/use-fundamentals'
import { formatFetchedAt } from '@/features/fundamentals/utils'
import { useCreateWishlistItem } from '@/features/wishlist/hooks/use-wishlist'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { queryClient } from '@/shared/providers/query-client'

import { EmptyState } from './EmptyState'

const TABS = ['mine', 'market'] as const
const KINDS = ['todos', 'tijolo', 'papel'] as const

const KIND_PARAMS: Record<(typeof KINDS)[number], FiiKind | undefined> = {
  todos: undefined,
  tijolo: 'BRICK',
  papel: 'PAPER'
}

const KIND_OPTIONS = [
  { value: 'todos', label: 'Tijolo e papel' },
  { value: 'tijolo', label: 'Só tijolo' },
  { value: 'papel', label: 'Só papel' }
]

// Tijolo tem 6 filtros e papel, 4: uma nota mínima não serviria aos dois
const MAX_MISSED = ['0', '1', '2', 'todas'] as const

const MAX_MISSED_OPTIONS = [
  { value: '0', label: 'Passa em todos' },
  { value: '1', label: 'Falta até 1 filtro' },
  { value: '2', label: 'Faltam até 2 filtros' },
  { value: 'todas', label: 'Todas as notas' }
]

interface SelectedFii {
  title: string
  analysis: FiiAnalysis
}

export function FiiAnalysisPanel() {
  const [tab, setTab] = useQueryState(
    'aba',
    parseAsStringLiteral(TABS).withDefault('mine')
  )
  const [search, setSearch] = useQueryState('search', { defaultValue: '' })
  const [kind, setKind] = useQueryState(
    'tipo',
    parseAsStringLiteral(KINDS).withDefault('todos')
  )
  const [maxMissed, setMaxMissed] = useQueryState(
    'faltam',
    parseAsStringLiteral(MAX_MISSED).withDefault('1')
  )
  const debouncedSearch = useDebouncedValue(search.trim())

  const [selected, setSelected] = useState<SelectedFii | null>(null)
  const [pending, setPending] = useState<FiiScreenerItem | null>(null)

  const portfolio = useFiiPortfolioAnalysis()
  const screenerParams = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      kind: KIND_PARAMS[kind],
      maxMissed: maxMissed === 'todas' ? undefined : Number(maxMissed)
    }),
    [debouncedSearch, kind, maxMissed]
  )
  const screener = useFiiScreener(screenerParams, tab === 'market')

  const { data: categories = [] } = useCategories()
  const fiiCategories = categories.filter(
    (category) => category.type === CategoryType.FII
  )
  const { mutateAsync: createWishlist, isPending: isAdding } =
    useCreateWishlistItem()

  // Melhor proporção de filtros primeiro; sem análise no fim
  const portfolioRows = useMemo(
    () =>
      (portfolio.data?.items ?? [])
        .map(
          (item): FiiTableRow => ({
            id: `${item.source}-${item.id}`,
            ticker: item.ticker,
            name: item.name,
            tags: [item.source === 'ASSET' ? 'Carteira' : 'Wishlist'],
            analysis: item.analysis
          })
        )
        .sort((a, b) => passRateOf(b.analysis) - passRateOf(a.analysis)),
    [portfolio.data]
  )

  const marketRows = (screener.data?.items ?? []).map(
    (item): FiiTableRow => ({
      id: item.ticker,
      ticker: item.ticker,
      name: item.companyName ?? '',
      tags: [
        ...(item.inPortfolio ? ['Na carteira'] : []),
        ...(item.inWishlist ? ['Na wishlist'] : [])
      ],
      analysis: item,
      onAddToWishlist:
        item.inPortfolio || item.inWishlist
          ? undefined
          : () => handleAddToWishlist(item)
    })
  )

  async function addToWishlist(item: FiiScreenerItem, categoryId: string) {
    try {
      await createWishlist({
        categoryId,
        ticker: item.ticker,
        name: item.companyName ?? item.ticker
      })
    } catch {
      // O hook já mostra o erro
      return
    }

    queryClient.invalidateQueries({ queryKey: [FUNDAMENTALS_QUERY_KEY] })
    setPending(null)
  }

  function handleAddToWishlist(item: FiiScreenerItem) {
    if (fiiCategories.length === 0) {
      toast.error('Crie uma categoria de FIIs para usar a wishlist.')
      return
    }

    if (fiiCategories.length === 1) {
      void addToWishlist(item, fiiCategories[0].id)
      return
    }

    setPending(item)
  }

  function handleSelect(row: FiiTableRow) {
    if (!row.analysis) return

    setSelected({
      title: `${row.ticker} · ${row.name}`,
      analysis: row.analysis
    })
  }

  const fetchedAt =
    tab === 'mine' ? portfolio.data?.fetchedAt : screener.data?.fetchedAt

  return (
    <div data-slot="fii-analysis-panel" className="space-y-4">
      <p className="text-muted-foreground text-xs">
        4 filtros para todos: DY ≥ 8% (papel: ≥ 10%), P/VP ≤ 1,05, rendimento
        coberto em pelo menos 80% pelo resultado recorrente e valor de mercado ≥
        R$ 500 mi. Fundos de tijolo têm mais 2: vacância ≤ 10% e 5 ou mais
        imóveis
        {fetchedAt && ` · dados de ${formatFetchedAt(fetchedAt)}`}
      </p>

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as (typeof TABS)[number])}
      >
        <TabsList>
          <TabsTrigger value="mine" className="cursor-pointer text-xs">
            Meus FIIs
          </TabsTrigger>
          <TabsTrigger value="market" className="cursor-pointer text-xs">
            Descobrir (B3)
          </TabsTrigger>
        </TabsList>

        <TabsContent value="mine" keepMounted className="pt-4">
          <Activity mode={tab === 'mine' ? 'visible' : 'hidden'}>
            {portfolio.isLoading ? (
              <Skeleton className="h-96 w-full rounded-xl" />
            ) : portfolio.isError ? (
              <EmptyState
                title="Indicadores indisponíveis"
                description="Não foi possível carregar a análise dos seus FIIs. Tente de novo mais tarde."
              />
            ) : portfolioRows.length === 0 ? (
              <EmptyState
                title="Nenhum FII na carteira ou na wishlist"
                description="Cadastre fundos em uma categoria de FIIs, ou use a aba Descobrir para encontrar candidatos."
              />
            ) : (
              <FiiAnalysisTable rows={portfolioRows} onSelect={handleSelect} />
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
                  placeholder="Buscar por ticker ou fundo..."
                  className="pl-8 text-xs"
                />
              </div>
              <FilterSelect
                value={kind}
                onChange={(value) => setKind(value as (typeof KINDS)[number])}
                options={KIND_OPTIONS}
                className="sm:w-40"
              />
              <FilterSelect
                value={maxMissed}
                onChange={(value) =>
                  setMaxMissed(value as (typeof MAX_MISSED)[number])
                }
                options={MAX_MISSED_OPTIONS}
                className="sm:w-48"
              />
              <span className="text-muted-foreground text-xs sm:ml-auto">
                Só FIIs com liquidez média diária ≥ R$ 1 mi
                {screener.data && ` · ${screener.data.items.length} fundos`}
              </span>
            </div>

            {screener.isLoading ? (
              <Skeleton className="h-96 w-full rounded-xl" />
            ) : screener.isError ? (
              <EmptyState
                title="Indicadores indisponíveis"
                description="Não foi possível carregar os dados do Fundamentus. Tente de novo mais tarde."
              />
            ) : marketRows.length === 0 ? (
              <EmptyState
                title="Nenhum FII encontrado"
                description="Aceite mais filtros reprovados ou limpe a busca."
              />
            ) : (
              <FiiAnalysisTable
                rows={marketRows}
                onSelect={handleSelect}
                isAdding={isAdding}
              />
            )}
          </Activity>
        </TabsContent>
      </Tabs>

      <Sheet
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      >
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 overflow-hidden p-0 data-[side=right]:sm:max-w-md"
        >
          <SheetHeader className="border-border border-b bg-muted/20 p-5">
            <SheetTitle className="font-bold text-foreground text-sm">
              {selected?.title}
            </SheetTitle>
            <SheetDescription className="text-muted-foreground text-xs">
              Análise do FII
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {selected && <FiiAnalysisCard analysis={selected.analysis} />}
          </div>
        </SheetContent>
      </Sheet>

      <AddToWishlistDialog
        ticker={pending?.ticker ?? null}
        categories={fiiCategories}
        isPending={isAdding}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
        onConfirm={(categoryId) => {
          if (pending) void addToWishlist(pending, categoryId)
        }}
      />
    </div>
  )
}

function passRateOf(analysis: FiiAnalysis | null): number {
  return analysis
    ? analysis.screening.passed / analysis.screening.total
    : Number.NEGATIVE_INFINITY
}
