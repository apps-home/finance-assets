'use client'

import { Skeleton } from '@lib/ui/components/skeleton'
import { cn } from '@lib/ui/lib/utils'

import type { UsStockAnalysis } from '../../api/types'
import { useUsStockAnalysis } from '../../hooks/use-fundamentals'
import { ComplementaryIndicators } from '../ComplementaryIndicators'
import { ExternalAnalysisLinks } from '../ExternalAnalysisLinks'
import { ScreeningSummary } from '../ScreeningSummary'

interface UsAnalysisCardProps {
  analysis: UsStockAnalysis
  className?: string
}

/** Os 6 filtros de uma ação US */
export function UsAnalysisCard({ analysis, className }: UsAnalysisCardProps) {
  return (
    <div data-slot="us-analysis-card" className={cn('space-y-3', className)}>
      {analysis.isEtf ? (
        <p className="rounded-lg bg-muted/40 p-3 text-muted-foreground text-xs">
          Não se aplica a ETFs: eles não têm lucro nem balanço próprios.
        </p>
      ) : (
        <>
          <ScreeningSummary
            screening={analysis.screening}
            fetchedAt={analysis.fetchedAt}
          />

          <ComplementaryIndicators indicators={analysis.complementary} />

          <p className="text-[10px] text-muted-foreground leading-snug">
            Resultados e balanço do Yahoo Finance e valor de mercado da Nasdaq,
            convertidos para dólar quando a empresa publica em outra moeda.
          </p>
        </>
      )}

      <ExternalAnalysisLinks ticker={analysis.ticker} type="US" />
    </div>
  )
}

interface UsAnalysisSectionProps {
  ticker: string
  className?: string
}

/** Busca e mostra a análise de uma ação US (detalhe de ativo e wishlist) */
export function UsAnalysisSection({
  ticker,
  className
}: UsAnalysisSectionProps) {
  const { data, isLoading, isError } = useUsStockAnalysis(ticker)

  if (isLoading) {
    return <Skeleton className={cn('h-72 w-full rounded-lg', className)} />
  }

  if (isError || !data) {
    return (
      <div className={cn('space-y-3', className)}>
        <p className="rounded-lg bg-muted/40 p-3 text-muted-foreground text-xs">
          Indicadores indisponíveis para {ticker}.
        </p>
        <ExternalAnalysisLinks ticker={ticker} type="US" />
      </div>
    )
  }

  return <UsAnalysisCard analysis={data} className={className} />
}
