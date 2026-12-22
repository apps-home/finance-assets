'use client'

import { Alert, AlertDescription } from '@lib/ui/components/alert'
import { Button } from '@lib/ui/components/button'
import { FilterSelect } from '@lib/ui/components/FilterSelect'
import { Skeleton } from '@lib/ui/components/skeleton'
import { CalendarClock, Coins, FileText, Info, Landmark } from 'lucide-react'
import { parseAsInteger, useQueryState } from 'nuqs'
import { useState } from 'react'

import { StatCard } from '@/features/dashboard/components/StatCard'
import type {
  IncomeTaxReport,
  TaxAssetItem
} from '@/features/income-tax/api/types'
import { DeclaredPositionDialog } from '@/features/income-tax/components/DeclaredPositionDialog'
import { TaxAssetsSection } from '@/features/income-tax/components/TaxAssetsSection'
import { TaxIncomeSection } from '@/features/income-tax/components/TaxIncomeSection'
import { useIncomeTaxReport } from '@/features/income-tax/hooks/use-income-tax'
import {
  getDefaultTaxYear,
  getForeignIncomeByAsset,
  getTaxYears,
  needsEditing
} from '@/features/income-tax/utils'

function sumBy<T>(items: T[], getValue: (item: T) => number) {
  return items.reduce((sum, item) => sum + getValue(item), 0)
}

function ReportSummary({ report }: { report: IncomeTaxReport }) {
  const { year, totals, assets, income } = report
  const foreignIncome = getForeignIncomeByAsset(income.sections)
  const changed = assets.filter((item) => needsEditing(item, foreignIncome))

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        title={`Bens em 31/12/${year - 1}`}
        value={sumBy(totals, (total) => total.previousCost)}
        icon={Landmark}
        subtitle="Custo, sem renda fixa"
      />
      <StatCard
        title={`Bens em 31/12/${year}`}
        value={sumBy(totals, (total) => total.currentCost)}
        icon={Landmark}
        subtitle="Custo, sem renda fixa"
      />
      <StatCard
        title="Itens para mexer"
        value={String(changed.length)}
        icon={FileText}
        subtitle={`de ${assets.length} em Bens e Direitos`}
      />
      <StatCard
        title={`Proventos de ${year}`}
        value={sumBy(income.sections, (section) => section.net)}
        icon={Coins}
        subtitle="Já sem o imposto registrado"
      />
    </div>
  )
}

export default function IncomeTaxClient() {
  const years = getTaxYears()
  const [selectedYear, setSelectedYear] = useQueryState(
    'year',
    parseAsInteger.withDefault(getDefaultTaxYear())
  )
  const year = years.includes(selectedYear) ? selectedYear : getDefaultTaxYear()

  const [editing, setEditing] = useState<TaxAssetItem | null>(null)
  const { data: report, isError, refetch } = useIncomeTaxReport(year)

  return (
    <div
      data-slot="income-tax-page"
      className="bg-background px-4 pt-4 pb-12 sm:px-6"
    >
      <div className="mx-auto max-w-screen-2xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-primary/10 p-3">
              <FileText className="size-8 text-primary" />
            </div>
            <div>
              <h1 className="font-bold text-2xl text-foreground sm:text-3xl">
                Imposto de Renda
              </h1>
              <p className="text-muted-foreground text-xs">
                O que mudar na declaração pré-preenchida em relação ao ano
                anterior
              </p>
            </div>
          </div>
          <FilterSelect
            value={String(year)}
            onChange={(value) => setSelectedYear(Number(value))}
            options={years.map((item) => ({
              value: String(item),
              label: `Declaração ${item + 1} (ano-base ${item})`
            }))}
            className="sm:w-64"
          />
        </div>

        {report ? (
          <>
            {report.isPartial && (
              <Alert
                variant="info"
                className="dark:bg-blue-950/40 dark:*:data-[slot=alert-description]:text-blue-200"
              >
                <CalendarClock />
                <AlertDescription>
                  {year} ainda não terminou. Os valores mostram a posição até
                  hoje e podem mudar até 31/12.
                </AlertDescription>
              </Alert>
            )}
            {report.exchangeRateUnavailable && (
              <Alert
                variant="warning"
                className="dark:bg-yellow-950/40 dark:*:data-[slot=alert-description]:text-yellow-200"
              >
                <Info />
                <AlertDescription>
                  O Banco Central não respondeu agora. Os valores em dólar podem
                  estar incompletos: recarregue a página em alguns minutos.
                </AlertDescription>
              </Alert>
            )}

            <ReportSummary report={report} />
            <TaxAssetsSection
              key={year}
              report={report}
              onEditPrevious={setEditing}
            />
            <TaxIncomeSection income={report.income} year={year} />

            <Alert>
              <Info />
              <AlertDescription>
                Esta página é um apoio: em caso de diferença, vale o informe de
                rendimentos. O CNPJ de cada empresa ou fundo também está nele.
                Os códigos são sugestões com base no IRPF 2026 e podem mudar;
                ETF, BDR e unit podem usar outros.
              </AlertDescription>
            </Alert>
          </>
        ) : isError ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-border border-dashed py-16 text-center">
            <p className="font-medium text-sm">
              Não foi possível carregar os dados de {year}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-96 w-full rounded-xl" />
          </>
        )}
      </div>

      {editing && (
        <DeclaredPositionDialog
          key={editing.assetId}
          item={editing}
          year={year - 1}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
