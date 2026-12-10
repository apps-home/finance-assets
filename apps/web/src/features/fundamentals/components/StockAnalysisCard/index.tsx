'use client'

import { Skeleton } from '@lib/ui/components/skeleton'
import { cn } from '@lib/ui/lib/utils'
import { Droplets, TriangleAlert } from 'lucide-react'

import type { StockAnalysis } from '../../api/types'
import { useStockAnalysis } from '../../hooks/use-fundamentals'
import {
  formatFetchedAt,
  formatIndicator,
  formatLiquidity,
  formatScore,
  STATUS_INFO,
  VERDICT_INFO,
  WARNING_CLASS
} from '../../utils'
import { ComplementaryIndicators } from '../ComplementaryIndicators'
import { ExternalAnalysisLinks } from '../ExternalAnalysisLinks'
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
  const verdict = VERDICT_INFO[screening.verdict]

  return (
    <div data-slot="stock-analysis-card" className={cn('space-y-3', className)}>
      <div
        className={cn(
          'flex items-center justify-between gap-2 rounded-lg p-3',
          verdict.className
        )}
      >
        <span className="font-semibold text-sm">{verdict.label}</span>
        <span className="font-bold text-sm tabular-nums">
          {formatScore(screening.passed, screening.total, screening.evaluated)}
        </span>
      </div>

      <ul className="divide-y divide-border rounded-lg border border-border">
        {screening.indicators.map((indicator) => {
          const status = STATUS_INFO[indicator.status]
          const Icon = status.icon

          return (
            <li key={indicator.key} className="space-y-1.5 px-3 py-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Icon className={cn('size-4 shrink-0', status.className)} />
                  <div>
                    <p className="font-medium text-foreground text-xs">
                      {indicator.label}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      Regra: {indicator.rule}
                      {indicator.note && ` · ${indicator.note}`}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    'font-semibold text-xs tabular-nums',
                    status.className
                  )}
                >
                  {formatIndicator(indicator)}
                </span>
              </div>
              {indicator.warning && (
                <p
                  className={cn(
                    'flex items-start gap-1.5 text-[10px] leading-snug',
                    WARNING_CLASS
                  )}
                >
                  <TriangleAlert className="mt-px size-3 shrink-0" />
                  {indicator.warning}
                </p>
              )}
            </li>
          )
        })}
      </ul>

      <div className="flex items-center justify-between gap-2 text-muted-foreground text-xs">
        <span className="flex items-center gap-1.5">
          <Droplets
            className={cn(
              'size-3.5',
              screening.liquidityOk === false && STATUS_INFO.FAIL.className
            )}
          />
          Liquidez diária: {formatLiquidity(screening.avgDailyLiquidity)}
          {screening.liquidityOk === false && ' (abaixo de R$ 2,5 mi)'}
        </span>
        <span>Dados de {formatFetchedAt(analysis.fetchedAt)}</span>
      </div>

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
