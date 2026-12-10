'use client'

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@lib/ui/components/tooltip'
import { cn } from '@lib/ui/lib/utils'
import { TriangleAlert } from 'lucide-react'

import type { ComplementaryIndicator } from '../../api/types'
import { formatComplementary, WARNING_CLASS } from '../../utils'

interface ComplementaryIndicatorsProps {
  indicators: ComplementaryIndicator<string>[]
  className?: string
}

/** Informações além dos filtros, em cor neutra: não contam na nota */
export function ComplementaryIndicators({
  indicators,
  className
}: ComplementaryIndicatorsProps) {
  const available = indicators.filter((item) => item.value !== null)
  const missing = indicators.filter((item) => item.value === null)
  const warnings = available.filter((item) => item.warning)

  if (available.length === 0) {
    return null
  }

  return (
    <section
      data-slot="complementary-indicators"
      className={cn('space-y-2', className)}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-medium text-foreground text-xs">
          Mais informações
        </h3>
        <span className="text-[10px] text-muted-foreground">
          Não contam na nota
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg bg-muted/40 p-3">
        {available.map((item) => (
          <div
            key={item.key}
            className="flex items-baseline justify-between gap-2"
          >
            <dt className="min-w-0 text-[11px] text-muted-foreground">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <span className="cursor-help underline decoration-dotted underline-offset-2">
                      {item.label}
                    </span>
                  }
                />
                <TooltipContent className="max-w-64">
                  {item.description}
                </TooltipContent>
              </Tooltip>
              {item.note && (
                <span className="block text-[10px]">{item.note}</span>
              )}
            </dt>
            <dd
              className={cn(
                'shrink-0 font-medium text-foreground text-xs tabular-nums',
                item.warning && WARNING_CLASS
              )}
            >
              {formatComplementary(item)}
            </dd>
          </div>
        ))}
      </dl>

      {warnings.length > 0 && (
        <ul className="space-y-1">
          {warnings.map((item) => (
            <li
              key={item.key}
              className={cn(
                'flex items-start gap-1.5 text-[10px] leading-snug',
                WARNING_CLASS
              )}
            >
              <TriangleAlert className="mt-px size-3 shrink-0" />
              <span>
                <strong className="font-medium">{item.label}:</strong>{' '}
                {item.warning}
              </span>
            </li>
          ))}
        </ul>
      )}

      {missing.length > 0 && (
        <p className="text-[10px] text-muted-foreground">
          Sem dado: {missing.map((item) => item.label).join(', ')}
        </p>
      )}
    </section>
  )
}
