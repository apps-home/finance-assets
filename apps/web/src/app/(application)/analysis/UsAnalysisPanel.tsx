'use client'

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@lib/ui/components/sheet'
import { Skeleton } from '@lib/ui/components/skeleton'
import { useMemo, useState } from 'react'

import type { UsPortfolioAnalysisItem } from '@/features/fundamentals/api/types'
import { UsAnalysisCard } from '@/features/fundamentals/components/UsAnalysisCard'
import { UsAnalysisTable } from '@/features/fundamentals/components/UsAnalysisTable'
import { useUsPortfolioAnalysis } from '@/features/fundamentals/hooks/use-fundamentals'
import { formatFetchedAt } from '@/features/fundamentals/utils'

import { EmptyState } from './EmptyState'

export function UsAnalysisPanel() {
  const [selected, setSelected] = useState<UsPortfolioAnalysisItem | null>(null)
  const portfolio = useUsPortfolioAnalysis()

  // Mais filtros aprovados primeiro; ETF e sem análise no fim
  const items = useMemo(
    () =>
      [...(portfolio.data?.items ?? [])].sort(
        (a, b) => scoreOf(b) - scoreOf(a)
      ),
    [portfolio.data]
  )
  const fetchedAt = portfolio.data?.fetchedAt

  return (
    <div data-slot="us-analysis-panel" className="space-y-4">
      <p className="text-muted-foreground text-xs">
        6 filtros: P/L até 25, ROE ≥ 15%, margem líquida ≥ 10%, dívida líquida /
        EBIT &lt; 3, CAGR do lucro ≥ 5% e retorno ao acionista (dividendos e
        recompras) ≥ 2%
        {fetchedAt && ` · dados de ${formatFetchedAt(fetchedAt)}`}
      </p>

      {portfolio.isLoading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : portfolio.isError ? (
        <EmptyState
          title="Indicadores indisponíveis"
          description="Não foi possível carregar a análise das suas ações US. Tente de novo mais tarde."
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Nenhuma ação US na carteira ou na wishlist"
          description="Cadastre ações em uma categoria de Ações US para ver a análise."
        />
      ) : (
        <UsAnalysisTable
          items={items}
          onSelect={(item) => {
            if (item.analysis) setSelected(item)
          }}
        />
      )}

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
              {selected && `${selected.ticker} · ${selected.name}`}
            </SheetTitle>
            <SheetDescription className="text-muted-foreground text-xs">
              Análise da ação
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {selected?.analysis && (
              <UsAnalysisCard analysis={selected.analysis} />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function scoreOf({ analysis }: UsPortfolioAnalysisItem): number {
  return analysis && !analysis.isEtf ? analysis.screening.passed : -1
}
