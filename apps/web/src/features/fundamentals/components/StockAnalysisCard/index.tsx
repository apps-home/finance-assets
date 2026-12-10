'use client'

import { Skeleton } from '@lib/ui/components/skeleton'
import { cn } from '@lib/ui/lib/utils'

import type { StockAnalysis } from '../../api/types'
import { useStockAnalysis } from '../../hooks/use-fundamentals'
import { ComplementaryIndicators } from '../ComplementaryIndicators'
import { ExternalAnalysisLinks } from '../ExternalAnalysisLinks'
import { ScreeningSummary } from '../ScreeningSummary'
import { StockInsightSection } from '../StockInsightSection'

interface StockAnalysisCardProps {
  analysis: StockAnalysis
  className?: string
}

/** Os 6 filtros fundamentalistas de uma ação, com valor, regra e resultado */
export function StockAnalysisCard({
  analysis,
  className
}: StockAnalysisCardProps) {
  const { screening } = analysis

  return (
    <div data-slot="stock-analysis-card" className={cn('space-y-3', className)}>
      <ScreeningSummary
        screening={screening}
        fetchedAt={analysis.fetchedAt}
        minLiquidityLabel="R$ 2,5 mi"
      />

      <ComplementaryIndicators indicators={analysis.complementary ?? []} />

      <p className="text-[10px] text-muted-foreground leading-snug">
        Análise quantitativa (indicadores do Fundamentus; crescimento do lucro,
        payout, caixa e trimestres do Yahoo Finance). Antes de investir, avalie
        também o negócio: setor, gestão, riscos e perspectivas.
      </p>

      <ExternalAnalysisLinks ticker={analysis.ticker} />

      <StockInsightSection
        ticker={analysis.ticker}
        labels={Object.fromEntries(
          screening.indicators.map((indicator) => [
            indicator.key,
            indicator.label
          ])
        )}
      />
    </div>
  )
}

interface StockAnalysisSectionProps {
  ticker: string
  className?: string
}

/** Busca e mostra a análise de um ticker (detalhe de ativo e wishlist) */
export function StockAnalysisSection({
  ticker,
  className
}: StockAnalysisSectionProps) {
  const { data, isLoading, isError } = useStockAnalysis(ticker)

  if (isLoading) {
    return <Skeleton className={cn('h-72 w-full rounded-lg', className)} />
  }

  if (isError || !data) {
    return (
      <div className={cn('space-y-3', className)}>
        <p className="rounded-lg bg-muted/40 p-3 text-muted-foreground text-xs">
          Indicadores fundamentalistas indisponíveis para {ticker}.
        </p>
        <ExternalAnalysisLinks ticker={ticker} />
      </div>
    )
  }

  return <StockAnalysisCard analysis={data} className={className} />
}
