'use client'

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@lib/ui/components/tooltip'
import { cn } from '@lib/ui/lib/utils'
import { TriangleAlert } from 'lucide-react'

import type { IndicatorResult } from '../../api/types'
import { formatIndicator, STATUS_INFO, WARNING_CLASS } from '../../utils'

interface IndicatorValueProps {
  indicator: IndicatorResult<string>
  className?: string
}

/** Valor do indicador na cor do resultado, com o aviso (se houver) no tooltip */
export function IndicatorValue({ indicator, className }: IndicatorValueProps) {
  const value = (
    <span className={STATUS_INFO[indicator.status].className}>
      {formatIndicator(indicator)}
    </span>
  )

  if (!indicator.warning) {
    return <span className={className}>{value}</span>
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            data-slot="indicator-value"
            className={cn(
              'inline-flex cursor-help items-center gap-1',
              className
            )}
          >
            <TriangleAlert className={cn('size-3', WARNING_CLASS)} />
            {value}
          </span>
        }
      />
      <TooltipContent className="max-w-64">{indicator.warning}</TooltipContent>
    </Tooltip>
  )
}
