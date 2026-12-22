'use client'

import { Button } from '@lib/ui/components/button'
import { useState } from 'react'

import { CATEGORY_TYPE_LABELS } from '@/features/categories/utils'
import { formatCurrency } from '@/shared/utils/format-currency'

import type {
  IncomeTaxReport,
  TaxAssetItem,
  TaxAssetReference
} from '../../api/types'
import { getForeignIncomeByAsset, needsEditing } from '../../utils'
import { TaxAssetCard } from '../TaxAssetCard'

interface TaxAssetsSectionProps {
  report: IncomeTaxReport
  onEditPrevious: (item: TaxAssetItem) => void
}

function ReferenceList({
  title,
  description,
  assets
}: {
  title: string
  description: string
  assets: TaxAssetReference[]
}) {
  if (assets.length === 0) return null

  return (
    <div className="rounded-xl border border-border border-dashed p-4">
      <h3 className="font-semibold text-sm">{title}</h3>
      <p className="mt-1 text-muted-foreground text-xs">{description}</p>
      <ul className="mt-2 list-inside list-disc text-xs">
        {assets.map((asset) => (
          <li key={asset.assetId}>
            {asset.ticker || asset.name}
            {asset.broker && ` (${asset.broker})`}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function TaxAssetsSection({
  report,
  onEditPrevious
}: TaxAssetsSectionProps) {
  const [showAll, setShowAll] = useState(false)

  const { year, assets, totals } = report
  const foreignIncome = getForeignIncomeByAsset(report.income.sections)
  const changed = assets.filter((item) => needsEditing(item, foreignIncome))
  const unchangedCount = assets.length - changed.length
  const visible = showAll ? assets : changed
  const hasSales = assets.some(({ operations }) =>
    operations.some(({ type }) => type === 'SELL')
  )

  return (
    <section data-slot="tax-assets-section" className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-lg">Bens e Direitos</h2>
          <p className="text-muted-foreground text-xs">
            O valor é o custo de compra, não o preço de mercado.
          </p>
        </div>
        {unchangedCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => setShowAll((current) => !current)}
          >
            {showAll
              ? 'Mostrar só o que mudou'
              : `Mostrar também os sem mudança (${unchangedCount})`}
          </Button>
        )}
      </div>

      {hasSales && (
        <p className="text-muted-foreground text-xs">
          Houve vendas em {year}. O lucro ou prejuízo delas é declarado à parte
          e ainda não é calculado aqui.
        </p>
      )}

      {visible.length === 0 && (
        <div className="rounded-2xl border border-border border-dashed py-12 text-center">
          <p className="font-medium text-sm">Nada mudou em {year}</p>
          <p className="mt-1 text-muted-foreground text-xs">
            {unchangedCount > 0
              ? 'Na declaração, repita os valores do ano anterior.'
              : 'Não há ativos de renda variável neste ano.'}
          </p>
        </div>
      )}

      {totals.map((total) => {
        const items = visible.filter(
          ({ categoryType }) => categoryType === total.categoryType
        )

        if (items.length === 0) return null

        return (
          <div key={total.categoryType} className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="font-semibold text-sm">
                {CATEGORY_TYPE_LABELS[total.categoryType]}
              </h3>
              <p className="text-muted-foreground text-xs tabular-nums">
                {formatCurrency(total.previousCost)} →{' '}
                <span className="font-semibold text-foreground">
                  {formatCurrency(total.currentCost)}
                </span>
                {total.assetsWithoutCost > 0 &&
                  ` · ${total.assetsWithoutCost} sem valor, fora da soma`}
              </p>
            </div>
            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
              {items.map((item) => (
                <TaxAssetCard
                  key={item.assetId}
                  item={item}
                  year={year}
                  foreignIncome={foreignIncome.get(item.assetId)}
                  onEditPrevious={onEditPrevious}
                />
              ))}
            </div>
          </div>
        )
      })}

      <ReferenceList
        title="Renda fixa"
        description="Copie o saldo de 31/12 do informe de rendimentos do banco ou da corretora. Aqui não dá para calcular o valor que vai na declaração."
        assets={report.fixedIncomeAssets}
      />
      <ReferenceList
        title="Ativos desativados sem operações"
        description="Não dá para saber quando saíram da carteira. Se você ainda tinha algum no ano anterior, registre a venda dele ou ajuste direto na declaração."
        assets={report.unresolvedAssets}
      />
    </section>
  )
}
