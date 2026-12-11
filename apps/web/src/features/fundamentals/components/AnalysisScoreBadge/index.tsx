'use client'

import { Badge } from '@lib/ui/components/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@lib/ui/components/tooltip'
import { cn } from '@lib/ui/lib/utils'

import type { PortfolioAnalysisSource, Screening } from '../../api/types'
import {
  useFiiPortfolioItemAnalysis,
  usePortfolioItemAnalysis,
  useUsPortfolioItemAnalysis
} from '../../hooks/use-fundamentals'
import { STATUS_INFO, VERDICT_INFO } from '../../utils'

interface AnalysisScoreBadgeProps {
  screening: Screening<string>
  className?: string
}

/** Nota "5/6" nos filtros fundamentalistas, com o resumo no tooltip */
export function AnalysisScoreBadge({
  screening,
  className
}: AnalysisScoreBadgeProps) {
  const verdict = VERDICT_INFO[screening.verdict]

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Badge
            data-slot="analysis-score-badge"
            variant="secondary"
            className={cn(
              'shrink-0 cursor-help border-0 px-1.5 py-0 font-semibold text-xs tabular-nums',
              verdict.className,
              className
            )}
          >
            {screening.passed}/{screening.total}
          </Badge>
        }
      />
      <TooltipContent className="max-w-64">
        <p className="mb-1 font-semibold">{verdict.label}</p>
        {screening.warnings > 0 && (
          <p className="mb-1">
            ⚠ {screening.warnings}{' '}
            {screening.warnings === 1
              ? 'valor a conferir'
              : 'valores a conferir'}
          </p>
        )}
        <ul className="space-y-0.5">
          {screening.indicators.map((indicator) => (
            <li key={indicator.key}>
              {indicator.status === 'PASS'
                ? '✓'
                : indicator.status === 'FAIL'
                  ? '✗'
                  : '–'}{' '}
              {indicator.label} (
              {STATUS_INFO[indicator.status].label.toLowerCase()})
            </li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  )
}

interface PortfolioScoreBadgeProps {
  source: PortfolioAnalysisSource
  id: string
  className?: string
}

/** Nota de um ativo ou item da wishlist (só aparece se houver análise) */
export function PortfolioScoreBadge({
  source,
  id,
  className
}: PortfolioScoreBadgeProps) {
  const analysis = usePortfolioItemAnalysis(source, id)

  if (!analysis) {
    return null
  }

  return (
    <AnalysisScoreBadge screening={analysis.screening} className={className} />
  )
}

/** Nota de um FII da carteira ou da wishlist */
export function FiiPortfolioScoreBadge({
  source,
  id,
  className
}: PortfolioScoreBadgeProps) {
  const analysis = useFiiPortfolioItemAnalysis(source, id)

  if (!analysis) {
    return null
  }

  return (
    <AnalysisScoreBadge screening={analysis.screening} className={className} />
  )
}

/** Nota de uma ação US da carteira ou da wishlist (ETF não tem nota) */
export function UsPortfolioScoreBadge({
  source,
  id,
  className
}: PortfolioScoreBadgeProps) {
  const analysis = useUsPortfolioItemAnalysis(source, id)

  if (!analysis || analysis.isEtf) {
    return null
  }

  return (
    <AnalysisScoreBadge screening={analysis.screening} className={className} />
  )
}
