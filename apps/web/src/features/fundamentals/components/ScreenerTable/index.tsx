'use client'

import { Badge } from '@lib/ui/components/badge'
import { Button } from '@lib/ui/components/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@lib/ui/components/table'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@lib/ui/components/tooltip'
import { cn } from '@lib/ui/lib/utils'
import { BookmarkPlus } from 'lucide-react'

import type { ScreenerItem } from '../../api/types'
import { formatLiquidity } from '../../utils'
import { AnalysisScoreBadge } from '../AnalysisScoreBadge'
import { IndicatorValue } from '../IndicatorValue'

const INDICATOR_HEADS = [
  { label: 'DY', hint: 'Dividend Yield > 6%' },
  { label: 'P/L', hint: 'Preço/Lucro entre 3 e 15' },
  { label: 'ROE', hint: 'Retorno sobre o patrimônio ≥ 12%' },
  { label: 'Marg. líq.', hint: 'Margem líquida ≥ 10%' },
  { label: 'DL/EBIT', hint: 'Dívida líquida / EBIT < 3' },
  {
    label: 'CAGR lucro',
    hint: 'Crescimento anual composto do lucro (até 5 anos) > 0%'
  }
]

/** Cabeçalhos dos 6 indicadores, na mesma ordem da análise */
export function IndicatorHeads() {
  return INDICATOR_HEADS.map((head) => (
    <TableHead key={head.label} className="text-right font-semibold text-xs">
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="cursor-help underline decoration-dotted">
              {head.label}
            </span>
          }
        />
        <TooltipContent>{head.hint}</TooltipContent>
      </Tooltip>
    </TableHead>
  ))
}

interface ScreenerTableProps {
  items: ScreenerItem[]
  onSelect: (item: ScreenerItem) => void
  onAddToWishlist: (item: ScreenerItem) => void
  isAdding?: boolean
  className?: string
}

export function ScreenerTable({
  items,
  onSelect,
  onAddToWishlist,
  isAdding = false,
  className
}: ScreenerTableProps) {
  return (
    <div
      data-slot="screener-table"
      className={cn(
        'overflow-hidden rounded-xl border border-border bg-card shadow-xs',
        className
      )}
    >
      <Table className="min-w-240">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-10 text-right font-semibold text-xs">
              #
            </TableHead>
            <TableHead className="sticky left-0 z-10 w-64 bg-card font-semibold text-xs">
              Ação
            </TableHead>
            <TableHead className="text-center font-semibold text-xs">
              Nota
            </TableHead>
            <IndicatorHeads />
            <TableHead className="text-right font-semibold text-xs">
              Liquidez
            </TableHead>
            <TableHead className="w-16 text-right font-semibold text-xs">
              Ações
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item, index) => (
            <TableRow
              key={item.ticker}
              tabIndex={0}
              onClick={() => onSelect(item)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(item)
                }
              }}
              className="group cursor-pointer transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
            >
              <TableCell className="text-right text-muted-foreground text-xs tabular-nums">
                {index + 1}
              </TableCell>
              <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-muted">
                <div className="flex items-center gap-2">
                  <Badge
                    variant="default"
                    className="shrink-0 px-2 py-0.5 font-bold text-xs"
                  >
                    {item.ticker}
                  </Badge>
                  <span className="max-w-32 truncate font-medium text-foreground text-xs">
                    {item.companyName ?? ''}
                  </span>
                  {item.inPortfolio && (
                    <Badge
                      variant="secondary"
                      className="border-0 px-1.5 py-0 text-[10px]"
                    >
                      Na carteira
                    </Badge>
                  )}
                  {item.inWishlist && (
                    <Badge
                      variant="secondary"
                      className="border-0 px-1.5 py-0 text-[10px]"
                    >
                      Na wishlist
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell className="text-center">
                <AnalysisScoreBadge screening={item.screening} />
              </TableCell>
              {item.screening.indicators.map((indicator) => (
                <TableCell
                  key={indicator.key}
                  className="text-right text-xs tabular-nums"
                >
                  <IndicatorValue indicator={indicator} />
                </TableCell>
              ))}
              <TableCell className="text-right text-muted-foreground text-xs tabular-nums">
                {formatLiquidity(item.screening.avgDailyLiquidity)}
              </TableCell>
              <TableCell className="text-right">
                {!item.inPortfolio && !item.inWishlist && (
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          disabled={isAdding}
                          aria-label={`Adicionar ${item.ticker} à wishlist`}
                          onClick={(e) => {
                            e.stopPropagation()
                            onAddToWishlist(item)
                          }}
                        >
                          <BookmarkPlus className="size-4" />
                        </Button>
                      }
                    />
                    <TooltipContent>Adicionar à wishlist</TooltipContent>
                  </Tooltip>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
