import {
  type CategorySummary,
  CategoryType
} from '@/modules/assets/categories/domain/category.entity'
import {
  type Dividend,
  DividendSource,
  DividendType
} from '@/modules/dividends/domain/dividend.entity'

import type { ExchangeRateLookup } from './exchange-rate-lookup'
import { resolveExchangeRate, TaxWarning } from './tax-position'

/** Ficha da declaração em que o provento entra */
export enum TaxIncomeKind {
  /** Dividendos de ações brasileiras: isentos */
  DIVIDEND = 'DIVIDEND',
  /** Rendimentos de FII: isentos */
  FII_INCOME = 'FII_INCOME',
  /** Juros sobre capital próprio: tributação exclusiva */
  JCP = 'JCP',
  /** Dividendos do exterior: informados no próprio bem */
  FOREIGN = 'FOREIGN',
  /** Sem regra automática: conferir no informe */
  OTHER = 'OTHER'
}

export interface TaxIncomeEntry {
  dividend: Dividend
  asset: { id: string; name: string; ticker: string }
  category: CategorySummary
}

export interface TaxIncomeRow {
  assetId: string
  name: string
  ticker: string
  currency: string
  /** Em reais; pagamentos sem cotação ficam de fora (`missingRates`) */
  gross: number
  tax: number
  net: number
  entries: number
  /** Lançamentos do sync, que são estimativas do que foi pago */
  syncedEntries: number
  /** Lançamentos sem o imposto retido informado (JCP e exterior) */
  missingTaxes: number
  missingRates: number
  /** Convertidos pela cotação cadastrada, por falta da PTAX */
  fallbackRates: number
}

export interface TaxIncomeSection {
  kind: TaxIncomeKind
  /** Código sugerido na ficha; null quando não há um único código */
  suggestedCode: string | null
  gross: number
  tax: number
  net: number
  rows: TaxIncomeRow[]
}

export interface HighDividendMonth {
  /** Quatro letras do ticker, que identificam a empresa na B3 */
  company: string
  month: number
  amount: number
}

export interface DividendToCheck {
  dividendId: string
  ticker: string
  name: string
  type: DividendType
  paymentDate: Date
  amount: number
  currency: string
}

export interface TaxIncomeReport {
  sections: TaxIncomeSection[]
  highDividendMonths: HighDividendMonth[]
  dividendsToCheck: DividendToCheck[]
}

const SUGGESTED_CODES: Record<TaxIncomeKind, string | null> = {
  [TaxIncomeKind.DIVIDEND]: '09',
  [TaxIncomeKind.FII_INCOME]: '26',
  [TaxIncomeKind.JCP]: '10',
  [TaxIncomeKind.FOREIGN]: null,
  [TaxIncomeKind.OTHER]: null
}

/**
 * Desde 2026 (Lei 15.270/2025), mais que isso da mesma empresa no mesmo mês
 * tem 10% retido na fonte.
 */
const HIGH_DIVIDEND_LIMIT = 50_000
const HIGH_DIVIDEND_FIRST_YEAR = 2026

const round = (value: number) => Math.round(value * 100) / 100

export function getIncomeKind(
  type: DividendType,
  categoryType: CategoryType
): TaxIncomeKind {
  if (categoryType === CategoryType.VARIABLE_US) return TaxIncomeKind.FOREIGN

  if (categoryType === CategoryType.VARIABLE_BR) {
    if (type === DividendType.DIVIDEND) return TaxIncomeKind.DIVIDEND
    if (type === DividendType.JCP) return TaxIncomeKind.JCP
  }

  if (
    categoryType === CategoryType.FII &&
    (type === DividendType.INCOME || type === DividendType.DIVIDEND)
  ) {
    return TaxIncomeKind.FII_INCOME
  }

  return TaxIncomeKind.OTHER
}

/**
 * O provedor de proventos da B3 só informa a data EX, usada também como
 * pagamento: um provento de dezembro pode ter caído na conta em janeiro.
 */
function mayBelongToNextYear({ dividend }: TaxIncomeEntry): boolean {
  return (
    dividend.source === DividendSource.SYNC &&
    dividend.paymentDate.getUTCMonth() === 11 &&
    dividend.comDate?.getTime() === dividend.paymentDate.getTime()
  )
}

/**
 * Proventos pagos no ano por ficha da declaração. `entries` traz também o ano
 * anterior, usado só na lista de datas a conferir.
 */
export function buildTaxIncome(
  entries: TaxIncomeEntry[],
  year: number,
  usdRate: ExchangeRateLookup
): TaxIncomeReport {
  const rowsByKind = new Map<TaxIncomeKind, Map<string, TaxIncomeRow>>()
  const amountByCompanyMonth = new Map<string, HighDividendMonth>()

  for (const { dividend, asset, category } of entries) {
    if (dividend.paymentDate.getUTCFullYear() !== year) continue

    const kind = getIncomeKind(dividend.type, category.type)
    const rows = rowsByKind.get(kind) ?? new Map<string, TaxIncomeRow>()
    const row = rows.get(asset.id) ?? {
      assetId: asset.id,
      name: asset.name,
      ticker: asset.ticker,
      currency: category.currency,
      gross: 0,
      tax: 0,
      net: 0,
      entries: 0,
      syncedEntries: 0,
      missingTaxes: 0,
      missingRates: 0,
      fallbackRates: 0
    }
    rowsByKind.set(kind, rows.set(asset.id, row))

    const { rate, warning } = resolveExchangeRate(
      { date: dividend.paymentDate, exchangeRate: dividend.exchangeRate },
      category.currency,
      usdRate
    )

    row.entries++
    if (dividend.source === DividendSource.SYNC) row.syncedEntries++
    if (warning === TaxWarning.RATE_FALLBACK) row.fallbackRates++
    if (
      dividend.taxAmount === null &&
      (kind === TaxIncomeKind.JCP || kind === TaxIncomeKind.FOREIGN)
    ) {
      row.missingTaxes++
    }

    if (rate === null) {
      row.missingRates++
      continue
    }

    const gross = dividend.amount * rate
    row.gross += gross
    row.tax += (dividend.taxAmount ?? 0) * rate

    if (kind === TaxIncomeKind.DIVIDEND && year >= HIGH_DIVIDEND_FIRST_YEAR) {
      const company = asset.ticker.slice(0, 4)
      const month = dividend.paymentDate.getUTCMonth() + 1
      const key = `${company}-${month}`
      const total = amountByCompanyMonth.get(key)?.amount ?? 0

      amountByCompanyMonth.set(key, { company, month, amount: total + gross })
    }
  }

  const sections = Object.values(TaxIncomeKind).flatMap((kind) => {
    const rows = [...(rowsByKind.get(kind)?.values() ?? [])]
      .map((row) => {
        const gross = round(row.gross)
        const tax = round(row.tax)

        return { ...row, gross, tax, net: round(gross - tax) }
      })
      .sort((a, b) => b.gross - a.gross)

    if (rows.length === 0) return []

    const sum = (key: 'gross' | 'tax' | 'net') =>
      round(rows.reduce((total, row) => total + row[key], 0))

    return [
      {
        kind,
        suggestedCode: SUGGESTED_CODES[kind],
        gross: sum('gross'),
        tax: sum('tax'),
        net: sum('net'),
        rows
      }
    ]
  })

  return {
    sections,
    highDividendMonths: [...amountByCompanyMonth.values()]
      .filter(({ amount }) => amount > HIGH_DIVIDEND_LIMIT)
      .map((item) => ({ ...item, amount: round(item.amount) }))
      .sort((a, b) => a.month - b.month),
    dividendsToCheck: entries
      .filter(mayBelongToNextYear)
      .sort(
        (a, b) =>
          a.dividend.paymentDate.getTime() - b.dividend.paymentDate.getTime()
      )
      .map(({ dividend, asset, category }) => ({
        dividendId: dividend.id,
        ticker: asset.ticker,
        name: asset.name,
        type: dividend.type,
        paymentDate: dividend.paymentDate,
        amount: dividend.netAmount,
        currency: category.currency
      }))
  }
}
