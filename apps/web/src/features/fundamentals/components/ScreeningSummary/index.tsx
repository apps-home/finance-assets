import { cn } from '@lib/ui/lib/utils'
import { Droplets, TriangleAlert } from 'lucide-react'

import type { Screening } from '../../api/types'
import {
  formatFetchedAt,
  formatIndicator,
  formatLiquidity,
  formatScore,
  STATUS_INFO,
  VERDICT_INFO,
  WARNING_CLASS
} from '../../utils'

interface ScreeningSummaryProps {
  screening: Screening<string>
  fetchedAt: string
  /** Liquidez mínima do ranking (ex.: "R$ 2,5 mi"); sem ela, não é exibida */
  minLiquidityLabel?: string
  className?: string
}

/** Nota, filtros (valor, regra e resultado) e liquidez de uma ação ou FII */
export function ScreeningSummary({
  screening,
  fetchedAt,
  minLiquidityLabel,
  className
}: ScreeningSummaryProps) {
  const verdict = VERDICT_INFO[screening.verdict]

  return (
    <div data-slot="screening-summary" className={cn('space-y-3', className)}>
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
        {minLiquidityLabel && (
          <span className="flex items-center gap-1.5">
            <Droplets
              className={cn(
                'size-3.5',
                screening.liquidityOk === false && STATUS_INFO.FAIL.className
              )}
            />
            Liquidez diária: {formatLiquidity(screening.avgDailyLiquidity)}
            {screening.liquidityOk === false &&
              ` (abaixo de ${minLiquidityLabel})`}
          </span>
        )}
        <span className="ml-auto">Dados de {formatFetchedAt(fetchedAt)}</span>
      </div>
    </div>
  )
}
