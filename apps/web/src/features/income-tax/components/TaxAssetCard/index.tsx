'use client'

import { Badge } from '@lib/ui/components/badge'
import { Button } from '@lib/ui/components/button'
import { cn } from '@lib/ui/lib/utils'
import { Pencil, TriangleAlert } from 'lucide-react'

import { TRANSACTION_TYPE_LABELS } from '@/features/transactions/utils'
import { formatCurrency } from '@/shared/utils/format-currency'
import { formatDate } from '@/shared/utils/format-date'
import { formatNumber, formatQuantity } from '@/shared/utils/format-number'

import type { TaxAssetItem, TaxIncomeRow, TaxPosition } from '../../api/types'
import {
  getWarningMessage,
  TAX_STATUS_COLORS,
  TAX_STATUS_LABELS,
  toCopyAmount
} from '../../utils'
import { CopyButton } from '../CopyButton'

interface TaxAssetCardProps {
  item: TaxAssetItem
  year: number
  foreignIncome?: TaxIncomeRow
  onEditPrevious: (item: TaxAssetItem) => void
}

function PositionBox({
  title,
  position,
  children
}: {
  title: string
  position: TaxPosition
  children?: React.ReactNode
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{title}</p>
      <div className="flex min-h-7 items-center justify-between gap-1">
        <p className="font-semibold text-sm tabular-nums">
          {position.costInBrl === null
            ? 'Sem valor em R$'
            : formatCurrency(position.costInBrl)}
        </p>
        <div className="flex items-center">
          {children}
          {position.costInBrl !== null && (
            <CopyButton
              value={toCopyAmount(position.costInBrl)}
              label={`valor de ${title}`}
            />
          )}
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground tabular-nums">
        Quantidade: {formatQuantity(position.quantity, 8)}
      </p>
    </div>
  )
}

export function TaxAssetCard({
  item,
  year,
  foreignIncome,
  onEditPrevious
}: TaxAssetCardProps) {
  const label = item.ticker || item.name

  return (
    <article
      data-slot="tax-asset-card"
      className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge className="px-2 py-0.5 text-xs">{label}</Badge>
        {item.ticker && (
          <span className="min-w-0 truncate text-muted-foreground text-xs">
            {item.name}
          </span>
        )}
        <Badge
          variant="secondary"
          className={cn('border-0 text-[10px]', TAX_STATUS_COLORS[item.status])}
        >
          {TAX_STATUS_LABELS[item.status]}
        </Badge>
        <span className="ml-auto text-[11px] text-muted-foreground">
          {item.suggestedGroup
            ? `Grupo ${item.suggestedGroup}${item.suggestedCode ? ` · Código ${item.suggestedCode}` : ''}`
            : 'Código: veja no informe'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <PositionBox title={`31/12/${year - 1}`} position={item.previous}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 text-muted-foreground"
            aria-label={`Corrigir o valor de ${label} em 31/12/${year - 1}`}
            title="Corrigir com o que você declarou"
            onClick={() => onEditPrevious(item)}
          >
            <Pencil className="size-3.5" />
          </Button>
        </PositionBox>
        <PositionBox title={`31/12/${year}`} position={item.current} />
      </div>

      {item.declaredPreviousId && (
        <p className="text-[11px] text-muted-foreground">
          O valor de {year - 1} foi informado por você.
        </p>
      )}

      {foreignIncome && (
        <p className="text-xs">
          Dividendos em {year}:{' '}
          <span className="font-semibold tabular-nums">
            {formatCurrency(foreignIncome.gross)}
          </span>
          {' · '}imposto pago no exterior:{' '}
          <span className="font-semibold tabular-nums">
            {formatCurrency(foreignIncome.tax)}
          </span>
        </p>
      )}

      <div className="flex items-start gap-1 rounded-lg bg-muted/40 py-1.5 pr-1.5 pl-3">
        <p className="wrap-break-word min-w-0 flex-1 py-1 text-xs">
          {item.description}
        </p>
        <CopyButton value={item.description} label="discriminação" />
      </div>

      {item.warnings.length > 0 && (
        <ul className="space-y-1">
          {item.warnings.map((warning) => (
            <li
              key={warning}
              className="flex items-start gap-1.5 text-amber-700 text-xs dark:text-amber-400"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              {getWarningMessage(warning, year)}
            </li>
          ))}
        </ul>
      )}

      {item.operations.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground">
            Operações de {year} ({item.operations.length})
          </summary>
          <ul className="mt-2 divide-y divide-border">
            {item.operations.map((operation, index) => (
              <li
                key={`${operation.date}-${index}`}
                className="flex flex-wrap justify-between gap-x-4 py-1.5 tabular-nums"
              >
                <span>
                  {formatDate(operation.date)} ·{' '}
                  {TRANSACTION_TYPE_LABELS[operation.type]}
                  {operation.quantity !== null
                    ? ` · ${formatQuantity(operation.quantity, 8)}`
                    : ` · proporção ${formatQuantity(operation.factor ?? 1)}`}
                </span>
                {operation.quantity !== null && (
                  <span>
                    {formatCurrency(operation.amount, item.currency)}
                    {operation.exchangeRate !== null &&
                      operation.amountInBrl !== null && (
                        <span className="text-muted-foreground">
                          {' '}
                          × {formatNumber(operation.exchangeRate, 4)} ={' '}
                          {formatCurrency(operation.amountInBrl)}
                        </span>
                      )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  )
}
