'use client'

import { Button } from '@lib/ui/components/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@lib/ui/components/popover'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@lib/ui/components/tooltip'
import { cn } from '@lib/ui/lib/utils'
import {
  ChevronsLeftRight,
  Coins,
  Edit,
  Eye,
  EyeOff,
  Loader2,
  Save,
  TrendingUp,
  X
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Category } from '@/features/categories/api/types'
import type { CreateBudgetDTO } from '@/features/dashboard/api/types'
import type { MonthData } from '@/features/dashboard/types/month-data'
import { VARIABLE_TYPES } from '@/features/dashboard/utils/month-closing'
import { calculateMonthTotal } from '@/features/dashboard/utils/month-data'
import { getCurrencyData } from '@/infrastructure/services/external/get-currency'
import { formatCurrency } from '@/shared/utils/format-currency'
import { formatCurrencyInput } from '@/shared/utils/format-currency-input'
import { formatNumber } from '@/shared/utils/format-number'
import { parseValue } from '@/shared/utils/parse-value'
import { TREND_CLASSES } from '@/shared/utils/trend-classes'

interface FinancialTableProps {
  data: MonthData[]
  categories: Category[]
  year: number
  /** Meses (1–12) ainda sendo fechados: ficam fora do crescimento do ano */
  partialMonths?: number[]
  onSaveCell: (dto: CreateBudgetDTO) => Promise<void>
}

interface GrowthStats {
  initialValue: number
  finalValue: number
  /** Variação do saldo no ano: aportes + valorização */
  growthDiff: number
  /** Aportes líquidos informados depois do primeiro mês */
  contributions: number
  hasContributions: boolean
  /** Variação que não veio de aporte (rendimento, valorização, câmbio) */
  valuation: number
  /** Valorização sobre o saldo inicial mais os aportes */
  valuationPercentage: number | null
}

interface CategoryStats extends GrowthStats {
  totalDividends: number
  yieldPercentage: number
  monthlyYieldPercentage: number
}

function buildGrowth(
  points: Array<{ value: number; contribution: number }>
): GrowthStats {
  const firstIndex = points.findIndex((point) => point.value > 0)
  let lastIndex = -1

  points.forEach((point, index) => {
    if (point.value > 0) lastIndex = index
  })

  if (firstIndex < 0) {
    return {
      initialValue: 0,
      finalValue: 0,
      growthDiff: 0,
      contributions: 0,
      hasContributions: false,
      valuation: 0,
      valuationPercentage: null
    }
  }

  const initialValue = points[firstIndex].value
  const finalValue = points[lastIndex].value
  const window = points.slice(firstIndex + 1, lastIndex + 1)
  const contributions = window.reduce(
    (sum, point) => sum + point.contribution,
    0
  )
  const growthDiff = finalValue - initialValue
  const valuation = growthDiff - contributions
  const base = initialValue + Math.max(contributions, 0)

  return {
    initialValue,
    finalValue,
    growthDiff,
    contributions,
    hasContributions: window.some((point) => point.contribution !== 0),
    valuation,
    valuationPercentage: base > 0 ? (valuation / base) * 100 : null
  }
}

const signed = (value: number) =>
  `${value >= 0 ? '+' : ''}${formatCurrency(value)}`

function GrowthCell({ stats, total }: { stats: GrowthStats; total?: boolean }) {
  const isPositive = stats.growthDiff >= 0
  const isValuationPositive = stats.valuation >= 0

  return (
    <div className="flex flex-col items-end gap-0.5 text-right">
      <span
        className={cn(
          'font-semibold text-sm tabular-nums',
          total && 'font-bold',
          isPositive ? 'text-primary' : TREND_CLASSES.negative.text
        )}
      >
        {signed(stats.growthDiff)}
      </span>
      {stats.hasContributions ? (
        <>
          <span className="whitespace-nowrap text-[11px] text-muted-foreground tabular-nums">
            Aportes {signed(stats.contributions)}
          </span>
          <span
            className={cn(
              'inline-flex items-center whitespace-nowrap rounded px-1.5 py-0.5 font-medium text-[11px] tabular-nums',
              isValuationPositive
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-red-500/10 text-red-600 dark:text-red-400'
            )}
          >
            Valorização {signed(stats.valuation)}
            {stats.valuationPercentage !== null &&
              ` (${stats.valuationPercentage >= 0 ? '+' : ''}${formatNumber(stats.valuationPercentage, 1)}%)`}
          </span>
        </>
      ) : (
        <span className="whitespace-nowrap text-[11px] text-muted-foreground">
          aportes não informados
        </span>
      )}
    </div>
  )
}

export function FinancialTable({
  data,
  categories,
  year,
  partialMonths = [],
  onSaveCell
}: FinancialTableProps) {
  const [showEmptyCategories, setShowEmptyCategories] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false })

  const updateScrollEdges = useCallback(() => {
    const element = scrollRef.current
    if (!element) return

    const maxScroll = element.scrollWidth - element.clientWidth

    setScrollEdges({
      left: element.scrollLeft > 1,
      right: element.scrollLeft < maxScroll - 1
    })
  }, [])

  // Categorias sem saldo em nenhum mês do ano ficam recolhidas
  const emptyCategoryIds = useMemo(
    () =>
      new Set(
        categories
          .filter((cat) =>
            data.every((row) => !((row[cat.name] as number) > 0))
          )
          .map((cat) => cat.id)
      ),
    [categories, data]
  )

  const visibleCategories = showEmptyCategories
    ? categories
    : categories.filter((cat) => !emptyCategoryIds.has(cat.id))

  // biome-ignore lint/correctness/useExhaustiveDependencies: recalcula ao mudar as colunas
  useEffect(() => {
    updateScrollEdges()

    const element = scrollRef.current
    if (!element || typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver(updateScrollEdges)
    observer.observe(element)

    return () => observer.disconnect()
  }, [updateScrollEdges, visibleCategories.length])

  const [editingCell, setEditingCell] = useState<{
    row: number
    col: string
  } | null>(null)

  const [tempValue, setTempValue] = useState('')
  const [tempDividend, setTempDividend] = useState('')
  const [tempContribution, setTempContribution] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const handleEdit = (
    rowIndex: number,
    columnName: string,
    currentValue: number,
    currentDividend?: number,
    currentContribution?: number
  ) => {
    setEditingCell({ row: rowIndex, col: columnName })

    const centavos = Math.round(currentValue * 100).toString()
    setTempValue(formatCurrencyInput(centavos))
    if (currentDividend && currentDividend > 0) {
      const dividendCentavos = Math.round(currentDividend * 100).toString()
      setTempDividend(formatCurrencyInput(dividendCentavos))
    } else {
      setTempDividend('')
    }
    if (currentContribution && currentContribution > 0) {
      const contributionCentavos = Math.round(
        currentContribution * 100
      ).toString()
      setTempContribution(formatCurrencyInput(contributionCentavos))
    } else {
      setTempContribution('')
    }
  }

  const handleSave = async () => {
    if (!editingCell) return

    const category = categories.find((c) => c.name === editingCell.col)

    if (!category) {
      console.error('Categoria não encontrada para a coluna:', editingCell.col)
      return
    }

    const amount = parseValue(tempValue)
    const monthIndex = editingCell.row + 1

    const exchangeRate =
      category.currency === 'BRL'
        ? 1
        : await getCurrencyData(category.currency, {
            month: monthIndex,
            year: year
          })

    const isVariable = VARIABLE_TYPES.includes(category.type)
    const dividendAmount =
      isVariable && tempDividend ? parseValue(tempDividend) : null

    const dto: CreateBudgetDTO = {
      categoryId: category.id,
      month: monthIndex,
      year: year,
      amount: amount,
      exchangeRate: exchangeRate,
      dividendAmount: dividendAmount,
      contributionAmount: tempContribution ? parseValue(tempContribution) : null
    }

    try {
      setIsSaving(true)

      await onSaveCell(dto)

      setEditingCell(null)
      setTempValue('')
      setTempDividend('')
      setTempContribution('')
    } catch (error) {
      console.error('Erro ao salvar', error)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    setEditingCell(null)
    setTempValue('')
    setTempDividend('')
    setTempContribution('')
  }

  const summaryStats = useMemo(() => {
    const categoryStats: Record<string, CategoryStats> = {}
    let overallTotalDividends = 0

    // Meses parciais não entram no crescimento: o saldo deles está incompleto
    const closedRows = data.filter(
      (row) => !partialMonths.includes(row.monthIndex)
    )
    const numberAt = (row: MonthData, key: string) =>
      typeof row[key] === 'number' ? (row[key] as number) : 0

    categories.forEach((cat) => {
      let totalDividends = 0
      let activeMonthsCount = 0
      let totalMonthlyYield = 0

      data.forEach((row) => {
        const val = numberAt(row, cat.name)
        const divVal = numberAt(row, `${cat.name}_dividend`)

        totalDividends += divVal

        if (val > 0) {
          activeMonthsCount += 1
          if (divVal > 0) {
            totalMonthlyYield += (divVal / val) * 100
          }
        }
      })

      overallTotalDividends += totalDividends

      const growth = buildGrowth(
        closedRows.map((row) => ({
          value: numberAt(row, cat.name),
          contribution: numberAt(row, `${cat.name}_contribution`)
        }))
      )

      categoryStats[cat.name] = {
        ...growth,
        totalDividends,
        yieldPercentage:
          growth.finalValue > 0
            ? (totalDividends / growth.finalValue) * 100
            : 0,
        monthlyYieldPercentage:
          activeMonthsCount > 0 ? totalMonthlyYield / activeMonthsCount : 0
      }
    })

    const overall = buildGrowth(
      closedRows.map((row) => ({
        value: calculateMonthTotal(row),
        contribution: categories.reduce(
          (sum, cat) => sum + numberAt(row, `${cat.name}_contribution`),
          0
        )
      }))
    )

    return {
      categories: categoryStats,
      overall: { ...overall, totalDividends: overallTotalDividends }
    }
  }, [data, categories, partialMonths])

  const { currentYear, currentMonthIndex } = useMemo(() => {
    const now = new Date()
    return {
      currentYear: now.getFullYear(),
      currentMonthIndex: now.getMonth()
    }
  }, [])

  const renderCell = (
    rowIndex: number,
    columnName: string,
    value: unknown,
    dividendValue?: number,
    exchangeRate = 1,
    contributionValue?: number
  ) => {
    const numericValue = typeof value === 'number' ? value : 0
    // O valor guardado já está convertido pela cotação; a edição trabalha com o valor original
    const originalValue = Number((numericValue / exchangeRate).toFixed(2))
    const isEditing =
      editingCell?.row === rowIndex && editingCell?.col === columnName

    const category = categories.find((c) => c.name === columnName)
    const isVariable = category ? VARIABLE_TYPES.includes(category.type) : false

    return (
      <Popover
        open={isEditing}
        onOpenChange={(open) => {
          if (!open) handleCancel()
        }}
      >
        <PopoverTrigger
          onClick={() =>
            handleEdit(
              rowIndex,
              columnName,
              originalValue,
              dividendValue,
              contributionValue
            )
          }
          className="group relative -m-1.5 flex w-full cursor-pointer items-center justify-end rounded-md p-1.5 transition-colors hover:bg-muted/80 focus:outline-none sm:pr-8"
        >
          <div className="flex flex-col items-end text-right">
            {numericValue > 0 ? (
              <p className="font-medium text-foreground/80 text-sm tabular-nums">
                {formatCurrency(numericValue)}
              </p>
            ) : (
              <span className="font-mono text-muted-foreground/30 text-xs">
                —
              </span>
            )}
            {dividendValue && dividendValue > 0 ? (
              <span className="mt-0.5 inline-flex items-center rounded bg-emerald-500/10 px-1.5 py-0.5 font-semibold text-emerald-400 text-xs">
                Dividendos: {formatCurrency(dividendValue)}
              </span>
            ) : null}
          </div>
          <Tooltip>
            <TooltipTrigger
              render={
                <span className="absolute right-1 inline-flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:text-primary group-hover:opacity-100">
                  <Edit className="size-3.5" />
                </span>
              }
            />
            <TooltipContent>Editar valor</TooltipContent>
          </Tooltip>
        </PopoverTrigger>

        {isEditing && (
          <PopoverContent
            align="end"
            side="bottom"
            sideOffset={6}
            className="w-[min(18rem,calc(100vw-2rem))] space-y-3 p-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-border/60 border-b pb-2">
              <div className="flex flex-col">
                <span className="font-semibold text-foreground text-xs">
                  {columnName}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {data[rowIndex]?.month} de {year}
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleCancel}
                className="size-8 text-muted-foreground hover:text-foreground sm:size-6"
              >
                <X className="size-3.5" />
              </Button>
            </div>

            <div className="space-y-2.5">
              <div className="space-y-1">
                <label
                  htmlFor={`val-${rowIndex}-${columnName}`}
                  className="font-medium text-[11px] text-muted-foreground"
                >
                  Saldo / Valor da Posição:
                </label>
                <input
                  id={`val-${rowIndex}-${columnName}`}
                  type="text"
                  value={tempValue}
                  autoFocus
                  disabled={isSaving}
                  onChange={(e) =>
                    setTempValue(formatCurrencyInput(e.target.value))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSave()
                    if (e.key === 'Escape') handleCancel()
                  }}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-base text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:py-1.5 sm:text-xs"
                  placeholder="R$ 0,00"
                />
                {category && category.currency !== 'BRL' && (
                  <p className="text-[11px] text-muted-foreground">
                    Informe o valor em {category.currency}. Ele é convertido
                    para R$ pela cotação do mês ao salvar.
                  </p>
                )}
              </div>

              {isVariable && (
                <div className="space-y-1">
                  <label
                    htmlFor={`div-${rowIndex}-${columnName}`}
                    className="font-medium text-[11px] text-muted-foreground"
                  >
                    Dividendos Recebidos no Mês:
                  </label>
                  <input
                    id={`div-${rowIndex}-${columnName}`}
                    type="text"
                    value={tempDividend}
                    disabled={isSaving}
                    onChange={(e) =>
                      setTempDividend(formatCurrencyInput(e.target.value))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSave()
                      if (e.key === 'Escape') handleCancel()
                    }}
                    className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-base text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:py-1.5 sm:text-xs"
                    placeholder="R$ 0,00"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label
                  htmlFor={`contrib-${rowIndex}-${columnName}`}
                  className="font-medium text-[11px] text-muted-foreground"
                >
                  Aporte líquido no mês (R$):
                </label>
                <input
                  id={`contrib-${rowIndex}-${columnName}`}
                  type="text"
                  value={tempContribution}
                  disabled={isSaving}
                  onChange={(e) =>
                    setTempContribution(formatCurrencyInput(e.target.value))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSave()
                    if (e.key === 'Escape') handleCancel()
                  }}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-base text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:py-1.5 sm:text-xs"
                  placeholder="R$ 0,00"
                />
                <p className="text-[11px] text-muted-foreground">
                  Quanto você investiu a mais neste mês. Usado para calcular a
                  rentabilidade real da carteira.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCancel}
                disabled={isSaving}
                className="h-9 px-2.5 text-xs sm:h-7"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={handleSave}
                disabled={isSaving}
                className="h-9 gap-1.5 px-3 text-xs sm:h-7"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="size-3.5" />
                    Salvar
                  </>
                )}
              </Button>
            </div>
          </PopoverContent>
        )}
      </Popover>
    )
  }

  const stickyLeftShadow = scrollEdges.left
    ? 'shadow-[10px_0_12px_-8px_color-mix(in_oklab,var(--foreground)_25%,transparent)]'
    : ''
  const stickyRightShadow = scrollEdges.right
    ? 'shadow-[-10px_0_12px_-8px_color-mix(in_oklab,var(--foreground)_25%,transparent),-1px_0_0_var(--border)]'
    : 'shadow-[-1px_0_0_var(--border)]'

  return (
    <div className="space-y-2">
      {(scrollEdges.left || scrollEdges.right || emptyCategoryIds.size > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            {(scrollEdges.left || scrollEdges.right) && (
              <>
                <ChevronsLeftRight className="size-3.5" />
                Role para o lado para ver todas as categorias
              </>
            )}
          </span>
          {emptyCategoryIds.size > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowEmptyCategories((value) => !value)}
              className="h-7 gap-1.5 px-2 text-[11px]"
            >
              {showEmptyCategories ? (
                <EyeOff className="size-3.5" />
              ) : (
                <Eye className="size-3.5" />
              )}
              {showEmptyCategories
                ? 'Ocultar categorias sem saldo'
                : `Mostrar ${emptyCategoryIds.size} ${emptyCategoryIds.size === 1 ? 'categoria' : 'categorias'} sem saldo`}
            </Button>
          )}
        </div>
      )}
      <div
        ref={scrollRef}
        onScroll={updateScrollEdges}
        className="overflow-x-auto rounded-md"
      >
        <table className="w-full min-w-max">
          <thead className="border-border border-b bg-muted/50 text-xs">
            <tr>
              <th
                className={`sticky left-0 z-10 bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] px-2 py-3.5 text-left font-semibold text-muted-foreground uppercase tracking-wider sm:px-4 ${stickyLeftShadow}`}
              >
                Mês
              </th>
              {visibleCategories.map((cat) => (
                <th
                  key={cat.id}
                  className="whitespace-nowrap px-2 py-3.5 text-right font-semibold text-muted-foreground sm:px-4 sm:pr-8"
                >
                  {cat.name}
                </th>
              ))}
              <th
                className={`sticky right-0 z-10 bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] px-2 py-3.5 text-right font-semibold text-primary uppercase tracking-wider sm:px-4 ${stickyRightShadow}`}
              >
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, index) => {
              const rowTotal = calculateMonthTotal(row)
              const isZeroMonth = rowTotal === 0
              const isCurrentMonth =
                year === currentYear && index === currentMonthIndex
              const isPartialMonth = partialMonths.includes(row.monthIndex)

              return (
                <tr
                  key={row.month}
                  className={`border-border/60 border-b transition-colors ${
                    isCurrentMonth
                      ? 'bg-primary/5 hover:bg-primary/10'
                      : isZeroMonth
                        ? 'opacity-40 hover:bg-muted/30 hover:opacity-100'
                        : 'hover:bg-muted/30'
                  }`}
                >
                  <td
                    className={`sticky left-0 z-10 whitespace-nowrap bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] px-2 py-3.5 font-semibold text-foreground text-xs sm:px-4 ${stickyLeftShadow}`}
                  >
                    <div className="flex items-center gap-2">
                      <span>{row.month}</span>
                      {isCurrentMonth && (
                        <span className="rounded bg-primary/15 px-1.5 py-0.5 font-semibold text-[10px] text-primary">
                          Atual
                        </span>
                      )}
                      {isPartialMonth && (
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-[10px] text-amber-600 dark:text-amber-400">
                                Parcial
                              </span>
                            }
                          />
                          <TooltipContent>
                            Faltam categorias neste mês; ele fica fora dos
                            totais
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </td>
                  {visibleCategories.map((cat) => {
                    const dividendVal =
                      typeof row[`${cat.name}_dividend`] === 'number'
                        ? (row[`${cat.name}_dividend`] as number)
                        : undefined
                    const contributionVal =
                      typeof row[`${cat.name}_contribution`] === 'number'
                        ? (row[`${cat.name}_contribution`] as number)
                        : undefined
                    const cellExchangeRate =
                      typeof row[`${cat.name}_exchangeRate`] === 'number'
                        ? (row[`${cat.name}_exchangeRate`] as number)
                        : undefined

                    return (
                      <td
                        key={`${row.month}-${cat.id}`}
                        className="px-2 py-4 text-right text-muted-foreground sm:px-4"
                      >
                        {renderCell(
                          index,
                          cat.name,
                          row[cat.name],
                          dividendVal,
                          cellExchangeRate,
                          contributionVal
                        )}
                      </td>
                    )
                  })}
                  <td
                    className={`sticky right-0 z-10 whitespace-nowrap bg-[color-mix(in_oklab,var(--muted)_40%,var(--card))] px-2 py-3.5 text-right text-xs sm:px-4 ${stickyRightShadow}`}
                  >
                    {rowTotal > 0 ? (
                      <span className="font-bold text-primary text-sm tabular-nums">
                        {formatCurrency(rowTotal)}
                      </span>
                    ) : (
                      <span className="font-mono text-muted-foreground/30 text-xs">
                        —
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot className="border-primary/30 border-t-2 bg-muted/30 font-medium">
            <tr className="group/foot border-border/60 border-b transition-colors hover:bg-muted/40">
              <td
                className={`sticky left-0 z-10 whitespace-nowrap bg-[color-mix(in_oklab,var(--muted)_30%,var(--card))] px-2 py-3.5 text-left transition-colors group-hover/foot:bg-[color-mix(in_oklab,var(--muted)_40%,var(--card))] sm:px-4 ${stickyLeftShadow}`}
              >
                <div className="flex items-center gap-2">
                  <div className="rounded bg-primary/10 p-1">
                    <Coins className="size-3.5 text-primary" />
                  </div>
                  <span className="font-semibold text-foreground text-xs">
                    Dividendos Anuais
                  </span>
                </div>
              </td>
              {visibleCategories.map((cat) => {
                const catStat = summaryStats.categories[cat.name]
                const hasDividends = catStat && catStat.totalDividends > 0

                return (
                  <td
                    key={`foot-div-${cat.id}`}
                    className="px-2 py-3.5 text-right text-xs sm:px-4 sm:pr-8"
                  >
                    {hasDividends ? (
                      <div className="flex flex-col items-end text-right">
                        <span className="font-bold text-primary text-sm tabular-nums">
                          {formatCurrency(catStat.totalDividends)}
                        </span>
                        {catStat.yieldPercentage > 0 && (
                          <span className="mt-0.5 inline-flex items-center whitespace-nowrap rounded bg-primary/10 px-1.5 py-0.5 font-medium text-[11px] text-primary tabular-nums">
                            DY {formatNumber(catStat.yieldPercentage)}% a.a. ·{' '}
                            {formatNumber(catStat.monthlyYieldPercentage)}% a.m.
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex justify-end">
                        <span className="items-center font-mono text-muted-foreground/40 text-xs">
                          —
                        </span>
                      </div>
                    )}
                  </td>
                )
              })}
              <td
                className={`sticky right-0 z-10 bg-[color-mix(in_oklab,var(--muted)_30%,var(--card))] px-2 py-3.5 text-right text-[13px] transition-colors group-hover/foot:bg-[color-mix(in_oklab,var(--muted)_40%,var(--card))] sm:px-4 ${stickyRightShadow}`}
              >
                <span className="font-bold text-[13px] text-primary">
                  {formatCurrency(summaryStats.overall.totalDividends)}
                </span>
              </td>
            </tr>
            <tr className="group/foot transition-colors hover:bg-muted/40">
              <td
                className={`sticky left-0 z-10 whitespace-nowrap bg-[color-mix(in_oklab,var(--muted)_30%,var(--card))] px-2 py-3.5 text-left transition-colors group-hover/foot:bg-[color-mix(in_oklab,var(--muted)_40%,var(--card))] sm:px-4 ${stickyLeftShadow}`}
              >
                <div className="flex items-center gap-2">
                  <div className="rounded bg-primary/10 p-1">
                    <TrendingUp className="size-3.5 text-primary" />
                  </div>
                  <span className="font-semibold text-foreground text-xs">
                    Crescimento no Ano
                  </span>
                </div>
              </td>
              {visibleCategories.map((cat) => {
                const catStat = summaryStats.categories[cat.name]
                if (
                  !catStat ||
                  (catStat.initialValue === 0 && catStat.finalValue === 0)
                ) {
                  return (
                    <td
                      key={`foot-growth-${cat.id}`}
                      className="px-2 py-3.5 text-right text-muted-foreground/40 text-xs sm:px-4 sm:pr-8"
                    >
                      <div className="flex justify-end font-mono">
                        <span>—</span>
                      </div>
                    </td>
                  )
                }

                return (
                  <td
                    key={`foot-growth-${cat.id}`}
                    className="px-2 py-3.5 text-right text-xs sm:px-4 sm:pr-8"
                  >
                    <GrowthCell stats={catStat} />
                  </td>
                )
              })}
              <td
                className={`sticky right-0 z-10 bg-[color-mix(in_oklab,var(--muted)_30%,var(--card))] px-2 py-3.5 text-right text-sm transition-colors group-hover/foot:bg-[color-mix(in_oklab,var(--muted)_40%,var(--card))] sm:px-4 ${stickyRightShadow}`}
              >
                <GrowthCell stats={summaryStats.overall} total />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
