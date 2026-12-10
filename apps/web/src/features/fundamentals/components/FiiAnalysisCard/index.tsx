'use client'

import { Badge } from '@lib/ui/components/badge'
import { Skeleton } from '@lib/ui/components/skeleton'
import { cn } from '@lib/ui/lib/utils'

import type { FiiAnalysis, FiiKind } from '../../api/types'
import { useFiiAnalysis } from '../../hooks/use-fundamentals'
import { FII_KIND_LABELS } from '../../utils'
import { ComplementaryIndicators } from '../ComplementaryIndicators'
import { ExternalAnalysisLinks } from '../ExternalAnalysisLinks'
import { ScreeningSummary } from '../ScreeningSummary'

const KIND_DESCRIPTIONS: Record<FiiKind, string> = {
  BRICK: 'Tem imóveis alugados: entram também a vacância e a quantidade.',
  PAPER:
    'Recebíveis, cotas de outros fundos ou Fiagro: só os 4 filtros comuns.',
  UNKNOWN: 'O Fundamentus não trouxe os dados dos imóveis deste fundo.'
}

interface FiiAnalysisCardProps {
  analysis: FiiAnalysis
  className?: string
}

/** Filtros de um FII: 6 para tijolo e 4 para papel */
export function FiiAnalysisCard({ analysis, className }: FiiAnalysisCardProps) {
  return (
    <div data-slot="fii-analysis-card" className={cn('space-y-3', className)}>
      <div className="flex items-center gap-2">
        <Badge variant="secondary" className="shrink-0 text-xs">
          {FII_KIND_LABELS[analysis.kind]}
        </Badge>
        <p className="text-[10px] text-muted-foreground leading-snug">
          {KIND_DESCRIPTIONS[analysis.kind]}
        </p>
      </div>

      <ScreeningSummary
        screening={analysis.screening}
        fetchedAt={analysis.fetchedAt}
        minLiquidityLabel="R$ 1 mi"
      />

      <ComplementaryIndicators indicators={analysis.complementary} />

      <p className="text-[10px] text-muted-foreground leading-snug">
        Indicadores do Fundamentus; o tipo do fundo é deduzido dos imóveis e do
        aluguel. Antes de investir, leia o relatório gerencial: inquilinos,
        contratos, devedores e gestão.
      </p>

      <ExternalAnalysisLinks ticker={analysis.ticker} type="FII" />
    </div>
  )
}

interface FiiAnalysisSectionProps {
  ticker: string
  className?: string
}

/** Busca e mostra a análise de um FII (detalhe de ativo e wishlist) */
export function FiiAnalysisSection({
  ticker,
  className
}: FiiAnalysisSectionProps) {
  const { data, isLoading, isError } = useFiiAnalysis(ticker)

  if (isLoading) {
    return <Skeleton className={cn('h-72 w-full rounded-lg', className)} />
  }

  if (isError || !data) {
    return (
      <div className={cn('space-y-3', className)}>
        <p className="rounded-lg bg-muted/40 p-3 text-muted-foreground text-xs">
          Indicadores indisponíveis para {ticker}.
        </p>
        <ExternalAnalysisLinks ticker={ticker} type="FII" />
      </div>
    )
  }

  return <FiiAnalysisCard analysis={data} className={className} />
}
