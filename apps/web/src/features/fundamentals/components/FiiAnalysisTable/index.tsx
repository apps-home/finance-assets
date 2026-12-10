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

import type { FiiAnalysis, FiiIndicatorKey } from '../../api/types'
import { FII_KIND_LABELS, formatLiquidity } from '../../utils'
import { AnalysisScoreBadge } from '../AnalysisScoreBadge'
import { IndicatorValue } from '../IndicatorValue'

const COLUMNS: { key: FiiIndicatorKey; label: string; hint: string }[] = [
  {
    key: 'dividendYield',
    label: 'DY',
    hint: 'Dividend Yield de 12 meses: ≥ 8% (tijolo) ou ≥ 10% (papel)'
  },
  { key: 'priceToBook', label: 'P/VP', hint: 'Preço sobre patrimônio ≤ 1,05' },
  {
    key: 'incomeCoverage',
    label: 'Cobertura',
    hint: 'Quanto do rendimento distribuído veio do resultado recorrente: ≥ 80%'
  },
  {
    key: 'marketCap',
    label: 'Valor merc.',
    hint: 'Valor de mercado ≥ R$ 500 mi'
  },
  { key: 'vacancy', label: 'Vacância', hint: 'Só tijolo: ≤ 10%' },
  { key: 'propertyCount', label: 'Imóveis', hint: 'Só tijolo: 5 ou mais' }
]

export interface FiiTableRow {
  id: string
  ticker: string
  name: string
  /** Etiquetas ao lado do nome (ex.: "Na carteira") */
  tags: string[]
  analysis: FiiAnalysis | null
  /** Ausente quando o fundo já está na carteira ou na wishlist */
  onAddToWishlist?: () => void
}

interface FiiAnalysisTableProps {
  rows: FiiTableRow[]
  onSelect: (row: FiiTableRow) => void
  isAdding?: boolean
  className?: string
}

export function FiiAnalysisTable({
  rows,
  onSelect,
  isAdding = false,
  className
}: FiiAnalysisTableProps) {
  const hasActions = rows.some((row) => row.onAddToWishlist)

  return (
    <div
      data-slot="fii-analysis-table"
      className={cn(
        'overflow-hidden rounded-xl border border-border bg-card shadow-xs',
        className
      )}
    >
      <Table className="min-w-260">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="sticky left-0 z-10 w-64 bg-card font-semibold text-xs">
              FII
            </TableHead>
            <TableHead className="font-semibold text-xs">Tipo</TableHead>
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
            <TableHead className="text-right font-semibold text-xs">
              Liquidez
            </TableHead>
            {hasActions && (
              <TableHead className="w-16 text-right font-semibold text-xs">
                Ações
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.id}
              tabIndex={0}
              onClick={() => onSelect(row)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(row)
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
                    {row.ticker}
                  </Badge>
                  <span className="max-w-40 truncate font-medium text-foreground text-xs">
                    {row.name}
                  </span>
                  {row.tags.map((tag) => (
                    <Badge
                      key={tag}
                      variant="secondary"
                      className="border-0 px-1.5 py-0 text-[10px]"
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </TableCell>
              {row.analysis ? (
                <AnalysisCells analysis={row.analysis} />
              ) : (
                <TableCell
                  colSpan={COLUMNS.length + 3}
                  className="text-center text-muted-foreground text-xs"
                >
                  Ticker não encontrado no Fundamentus
                </TableCell>
              )}
              {hasActions && (
                <TableCell className="text-right">
                  {row.onAddToWishlist && (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={isAdding}
                            aria-label={`Adicionar ${row.ticker} à wishlist`}
                            onClick={(e) => {
                              e.stopPropagation()
                              row.onAddToWishlist?.()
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
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function AnalysisCells({ analysis }: { analysis: FiiAnalysis }) {
  const { screening } = analysis

  return (
    <>
      <TableCell className="text-muted-foreground text-xs">
        {FII_KIND_LABELS[analysis.kind]}
      </TableCell>
      <TableCell className="text-center">
        <AnalysisScoreBadge screening={screening} />
      </TableCell>
      {COLUMNS.map((column) => {
        const indicator = screening.indicators.find(
          (item) => item.key === column.key
        )

        return (
          <TableCell
            key={column.key}
            className="text-right text-xs tabular-nums"
          >
            {indicator ? (
              <IndicatorValue indicator={indicator} />
            ) : (
              <span className="text-[10px] text-muted-foreground">n/a</span>
            )}
          </TableCell>
        )
      })}
      <TableCell className="text-right text-muted-foreground text-xs tabular-nums">
        {formatLiquidity(screening.avgDailyLiquidity)}
      </TableCell>
    </>
  )
}
