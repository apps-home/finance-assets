'use client'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@lib/ui/components/table'
import { TriangleAlert } from 'lucide-react'

import { formatCurrency } from '@/shared/utils/format-currency'
import { formatDate } from '@/shared/utils/format-date'
import { MONTH_NAMES } from '@/shared/utils/month-names'

import type {
  TaxIncomeReport,
  TaxIncomeSection as TaxIncomeSectionData
} from '../../api/types'
import { getIncomeNotes, INCOME_SECTION_INFO, toCopyAmount } from '../../utils'
import { CopyButton } from '../CopyButton'

interface TaxIncomeSectionProps {
  income: TaxIncomeReport
  year: number
}

function IncomeTable({ section }: { section: TaxIncomeSectionData }) {
  const info = INCOME_SECTION_INFO[section.kind]
  const notes = getIncomeNotes(section)
  const hasTax =
    section.kind === 'JCP' || section.kind === 'FOREIGN' || section.tax > 0

  // JCP entra pelo líquido; nas demais fichas o imposto é informado à parte
  const declared = section.kind === 'JCP' ? 'net' : 'gross'

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2 p-4">
        <div className="min-w-0">
          <h3 className="font-semibold text-sm">{info.title}</h3>
          <p className="text-muted-foreground text-xs">
            {info.sheet}
            {section.suggestedCode && ` · Código ${section.suggestedCode}`}
          </p>
        </div>
        <p className="font-semibold text-sm tabular-nums">
          {formatCurrency(section[declared])}
        </p>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4 text-xs">Ativo</TableHead>
            {hasTax && (
              <>
                <TableHead className="text-right text-xs">
                  {declared === 'net' ? 'Bruto' : 'Líquido'}
                </TableHead>
                <TableHead className="text-right text-xs">Imposto</TableHead>
              </>
            )}
            <TableHead className="text-right text-xs">
              {hasTax ? (declared === 'net' ? 'Líquido' : 'Bruto') : 'Valor'}
            </TableHead>
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {section.rows.map((row) => (
            <TableRow key={row.assetId}>
              <TableCell className="pl-4 font-medium text-xs">
                {row.ticker || row.name}
              </TableCell>
              {hasTax && (
                <>
                  <TableCell className="text-right text-xs tabular-nums">
                    {formatCurrency(declared === 'net' ? row.gross : row.net)}
                  </TableCell>
                  <TableCell className="text-right text-xs tabular-nums">
                    {formatCurrency(row.tax)}
                  </TableCell>
                </>
              )}
              <TableCell className="text-right font-semibold text-xs tabular-nums">
                {formatCurrency(row[declared])}
              </TableCell>
              <TableCell className="py-1 pl-0">
                <CopyButton
                  value={toCopyAmount(row[declared])}
                  label={`valor de ${row.ticker || row.name}`}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {notes.length > 0 && (
        <ul className="space-y-1 border-border border-t p-4">
          {notes.map((note) => (
            <li
              key={note}
              className="flex items-start gap-1.5 text-amber-700 text-xs dark:text-amber-400"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              {note}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function TaxIncomeSection({ income, year }: TaxIncomeSectionProps) {
  const { sections, highDividendMonths, dividendsToCheck } = income

  return (
    <section data-slot="tax-income-section" className="space-y-4">
      <div>
        <h2 className="font-semibold text-lg">Proventos recebidos</h2>
        <p className="text-muted-foreground text-xs">
          O que caiu na conta em {year}, separado pela ficha da declaração.
        </p>
      </div>

      {sections.length === 0 ? (
        <div className="rounded-2xl border border-border border-dashed py-12 text-center">
          <p className="font-medium text-sm">Nenhum provento em {year}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {sections.map((section) => (
            <IncomeTable key={section.kind} section={section} />
          ))}
        </div>
      )}

      {highDividendMonths.length > 0 && (
        <div className="rounded-xl border border-border p-4">
          <h3 className="font-semibold text-sm">
            Dividendos acima de R$ 50 mil no mês
          </h3>
          <p className="mt-1 text-muted-foreground text-xs">
            Desde 2026, passar desse valor na mesma empresa e no mesmo mês gera
            10% de imposto na fonte. Confira o informe.
          </p>
          <ul className="mt-2 list-inside list-disc text-xs">
            {highDividendMonths.map(({ company, month, amount }) => (
              <li key={`${company}-${month}`}>
                {company} em {MONTH_NAMES[month - 1].toLowerCase()}:{' '}
                {formatCurrency(amount)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {dividendsToCheck.length > 0 && (
        <details className="rounded-xl border border-border p-4">
          <summary className="cursor-pointer font-semibold text-sm">
            Proventos de dezembro para conferir ({dividendsToCheck.length})
          </summary>
          <p className="mt-1 text-muted-foreground text-xs">
            A importação automática não traz a data exata do pagamento. Se algum
            caiu na conta só em janeiro, ele é do ano seguinte: corrija a data
            em Proventos.
          </p>
          <ul className="mt-2 list-inside list-disc text-xs tabular-nums">
            {dividendsToCheck.map((item) => (
              <li key={item.dividendId}>
                {item.ticker || item.name}, {formatDate(item.paymentDate)}:{' '}
                {formatCurrency(item.amount, item.currency)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
