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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@lib/ui/components/tooltip'
import { cn } from '@lib/ui/lib/utils'

import type { UsIndicatorKey, UsPortfolioAnalysisItem } from '../../api/types'
import { AnalysisScoreBadge } from '../AnalysisScoreBadge'
import { IndicatorValue } from '../IndicatorValue'

const COLUMNS: { key: UsIndicatorKey; label: string; hint: string }[] = [
  { key: 'priceEarnings', label: 'P/L', hint: 'Preço sobre lucro: até 25' },
  {
    key: 'returnOnEquity',
    label: 'ROE',
    hint: 'Retorno sobre patrimônio ≥ 15%'
  },
  { key: 'netMargin', label: 'Margem', hint: 'Margem líquida ≥ 10%' },
  {
    key: 'netDebtToEbit',
    label: 'Dív./EBIT',
    hint: 'Dívida líquida sobre EBIT < 3'
  },
  { key: 'profitCagr', label: 'CAGR lucro', hint: 'Crescimento anual ≥ 5%' },
  {
    key: 'shareholderYield',
    label: 'Retorno',
    hint: 'Dividendos + recompras − emissões sobre o valor de mercado ≥ 2%'
  }
]

const SOURCE_LABELS: Record<UsPortfolioAnalysisItem['source'], string> = {
  ASSET: 'Carteira',
  WISHLIST: 'Wishlist'
}

interface UsAnalysisTableProps {
  items: UsPortfolioAnalysisItem[]
  onSelect: (item: UsPortfolioAnalysisItem) => void
  className?: string
}

export function UsAnalysisTable({
  items,
  onSelect,
  className
}: UsAnalysisTableProps) {
  return (
    <div
      data-slot="us-analysis-table"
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
            {COLUMNS.map((column) => (
              <TableHead
                key={column.key}
                className="text-right font-semibold text-xs"
              >
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <span className="cursor-help underline decoration-dotted">
                        {column.label}
                      </span>
                    }
                  />
                  <TooltipContent>{column.hint}</TooltipContent>
                </Tooltip>
              </TableHead>
            ))}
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
              <TableCell className="text-muted-foreground text-xs">
                {SOURCE_LABELS[item.source]}
              </TableCell>
              <ScreeningCells item={item} />
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function ScreeningCells({ item }: { item: UsPortfolioAnalysisItem }) {
  const { analysis } = item

  if (!analysis || analysis.isEtf) {
    return (
      <TableCell
        colSpan={COLUMNS.length + 1}
        className="text-center text-muted-foreground text-xs"
      >
        {analysis ? 'Não se aplica a ETFs' : 'Indicadores indisponíveis'}
      </TableCell>
    )
  }

  return (
    <>
      <TableCell className="text-center">
        <AnalysisScoreBadge screening={analysis.screening} />
      </TableCell>
      {COLUMNS.map((column) => {
        const indicator = analysis.screening.indicators.find(
          (entry) => entry.key === column.key
        )

        return (
          <TableCell
            key={column.key}
            className="text-right text-xs tabular-nums"
          >
            {indicator && <IndicatorValue indicator={indicator} />}
          </TableCell>
        )
      })}
    </>
  )
}
