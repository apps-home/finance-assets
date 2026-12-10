import { CheckCircle2, CircleDashed, CircleMinus, XCircle } from 'lucide-react'

import type {
  ComplementaryIndicator,
  FiiKind,
  IndicatorResult,
  IndicatorStatus,
  IndicatorUnit,
  ScreeningVerdict
} from '../api/types'

export const VERDICT_INFO: Record<
  ScreeningVerdict,
  { label: string; className: string }
> = {
  APPROVED: {
    label: 'Passou em todos os filtros',
    className: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
  },
  PARTIAL: {
    label: 'Passou em parte dos filtros',
    className: 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
  },
  REJECTED: {
    label: 'Reprovou na maioria dos filtros',
    className: 'bg-red-500/15 text-red-600 dark:text-red-400'
  },
  NO_DATA: {
    label: 'Sem dados',
    className: 'bg-muted text-muted-foreground'
  }
}

export const STATUS_INFO: Record<
  IndicatorStatus,
  { label: string; icon: typeof CheckCircle2; className: string }
> = {
  PASS: {
    label: 'Aprovado',
    icon: CheckCircle2,
    className: 'text-emerald-600 dark:text-emerald-400'
  },
  FAIL: {
    label: 'Reprovado',
    icon: XCircle,
    className: 'text-red-600 dark:text-red-400'
  },
  MISSING: {
    label: 'Sem dado',
    icon: CircleMinus,
    className: 'text-muted-foreground'
  }
}

export const NO_ANALYSIS_ICON = CircleDashed

/** Cor dos avisos (valor aprovado que merece conferência) */
export const WARNING_CLASS = 'text-amber-600 dark:text-amber-400'

const PERCENT_KEYS = new Set([
  'dividendYield',
  'returnOnEquity',
  'netMargin',
  'profitCagr'
])

export const FII_KIND_LABELS: Record<FiiKind, string> = {
  BRICK: 'Tijolo',
  PAPER: 'Papel',
  UNKNOWN: 'Tipo não informado'
}

/** Valor do indicador no formato da unidade (nas ações, definida pela chave) */
export function formatIndicator(indicator: IndicatorResult<string>): string {
  const { value, key, unit } = indicator

  if (value === null) {
    return '—'
  }

  return formatValue(
    value,
    unit ?? (PERCENT_KEYS.has(key) ? 'PERCENT' : 'MULTIPLE')
  )
}

export function formatComplementary(
  indicator: ComplementaryIndicator<string>
): string {
  return indicator.value === null
    ? '—'
    : formatValue(indicator.value, indicator.unit)
}

function formatValue(value: number, unit: IndicatorUnit): string {
  if (unit === 'MONEY') {
    return formatAbbreviatedCurrency(value)
  }

  if (unit === 'COUNT') {
    return value.toLocaleString('pt-BR')
  }

  const formatted = value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })

  return unit === 'PERCENT' ? `${formatted}%` : formatted
}

/** Liquidez em reais, abreviada (ex.: R$ 12,3 mi) */
export function formatLiquidity(value: number | null): string {
  return value === null ? '—' : formatAbbreviatedCurrency(value)
}

function formatAbbreviatedCurrency(value: number): string {
  if (value >= 1_000_000_000) {
    return `R$ ${(value / 1_000_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} bi`
  }

  if (value >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  }

  return `R$ ${(value / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil`
}

/** "4/6", com os indicadores sem dado à parte quando houver */
export function formatScore(passed: number, total: number, evaluated: number) {
  const missing = total - evaluated

  return missing > 0
    ? `${passed}/${total} · ${missing} sem dado`
    : `${passed}/${total}`
}

/** Data da coleta no fuso do navegador (é um instante, não uma data de calendário) */
export function formatFetchedAt(value: string): string {
  return new Date(value).toLocaleDateString('pt-BR')
}
