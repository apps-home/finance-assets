'use client'

import { Badge } from '@lib/ui/components/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@lib/ui/components/table'
import { cn } from '@lib/ui/lib/utils'

import type { PortfolioAnalysisItem } from '../../api/types'
import { AnalysisScoreBadge } from '../AnalysisScoreBadge'
import { IndicatorValue } from '../IndicatorValue'
import { IndicatorHeads } from '../ScreenerTable'

const SOURCE_LABELS: Record<PortfolioAnalysisItem['source'], string> = {
  ASSET: 'Carteira',
  WISHLIST: 'Wishlist'
}

interface PortfolioAnalysisTableProps {
  items: PortfolioAnalysisItem[]
  onSelect: (item: PortfolioAnalysisItem) => void
  className?: string
}

export function PortfolioAnalysisTable({
  items,
  onSelect,
  className
}: PortfolioAnalysisTableProps) {
  return (
    <div
      data-slot="portfolio-analysis-table"
      className={cn(
        'overflow-hidden rounded-xl border border-border bg-card shadow-xs',
        className
      )}
    >
      <Table className="min-w-220">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="sticky left-0 z-10 w-64 bg-card font-semibold text-xs">
              Ação
            </TableHead>
            <TableHead className="font-semibold text-xs">Origem</TableHead>
            <TableHead className="text-center font-semibold text-xs">
              Nota
            </TableHead>
            <IndicatorHeads />
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow
              key={`${item.source}-${item.id}`}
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
              <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-muted">
                <div className="flex items-center gap-2">
                  <Badge
                    variant="default"
                    className="shrink-0 px-2 py-0.5 font-bold text-xs"
                  >
                    {item.ticker}
                  </Badge>
                  <span className="max-w-40 truncate font-medium text-foreground text-xs">
                    {item.name}
                  </span>
                </div>
              </TableCell>
              <TableCell>
                <Badge
                  variant="secondary"
                  className="border-0 px-1.5 py-0 text-[10px]"
                >
                  {SOURCE_LABELS[item.source]}
                </Badge>
              </TableCell>
              <TableCell className="text-center">
                {item.analysis ? (
                  <AnalysisScoreBadge screening={item.analysis.screening} />
                ) : (
                  <span className="text-muted-foreground text-xs">
                    Sem dados
                  </span>
                )}
              </TableCell>
              {item.analysis ? (
                item.analysis.screening.indicators.map((indicator) => (
                  <TableCell
                    key={indicator.key}
                    className="text-right text-xs tabular-nums"
                  >
                    <IndicatorValue indicator={indicator} />
                  </TableCell>
                ))
              ) : (
                <TableCell
                  colSpan={6}
                  className="text-center text-muted-foreground text-xs"
                >
                  Ticker não encontrado no Fundamentus
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
