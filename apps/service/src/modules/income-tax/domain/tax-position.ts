import { sortTransactions } from '@/modules/transactions/domain/position'
import {
  type Transaction,
  TransactionType
} from '@/modules/transactions/domain/transaction.entity'

import type { ExchangeRateLookup } from './exchange-rate-lookup'
import type { TaxDeclaredPosition } from './tax-declared-position.entity'

/** Sobra de arredondamento abaixo disso é tratada como posição zerada */
export const TAX_QUANTITY_EPSILON = 1e-8

/** O que o usuário precisa conferir antes de copiar o valor do ativo */
export enum TaxWarning {
  /** O saldo inicial foi registrado depois do 31/12 avaliado */
  ESTIMATED_OPENING = 'ESTIMATED_OPENING',
  /** Sem operações: usa a quantidade e o preço médio do cadastro */
  NO_TRANSACTIONS = 'NO_TRANSACTIONS',
  /** Quantidade cadastrada sem preço médio */
  MISSING_COST = 'MISSING_COST',
  /** Posição em moeda estrangeira sem o custo em reais */
  MISSING_OPENING_RATE = 'MISSING_OPENING_RATE',
  /** Sem a PTAX: usa a cotação digitada na operação */
  RATE_FALLBACK = 'RATE_FALLBACK',
  /** Sem nenhuma cotação para a operação */
  RATE_MISSING = 'RATE_MISSING',
  /** Venda maior que a posição calculada */
  INCONSISTENT_SALE = 'INCONSISTENT_SALE',
  /** O valor declarado mais as operações não chega à quantidade do cadastro */
  QUANTITY_MISMATCH = 'QUANTITY_MISMATCH',
  /** O mesmo ativo está em mais de um cadastro: some os valores */
  DUPLICATE_TICKER = 'DUPLICATE_TICKER'
}

export interface TaxPosition {
  quantity: number
  /** Custo de aquisição em reais; null quando não dá para calcular */
  costInBrl: number | null
}

export interface TaxPositionInput {
  asset: { quantity: number | null; averagePrice: number | null }
  currency: string
  transactions: Transaction[]
  declared: TaxDeclaredPosition[]
  /** PTAX de venda; só vale para categorias em dólar */
  usdRate: ExchangeRateLookup
}

export interface TaxPositionResult {
  position: TaxPosition
  warnings: TaxWarning[]
}

export function endOfYearUtc(year: number): Date {
  return new Date(Date.UTC(year, 11, 31))
}

/**
 * Cotação que converte uma operação para reais: a PTAX de venda do dia, como
 * pede a Receita, e só na falta dela a que o usuário digitou.
 */
export function resolveExchangeRate(
  { date, exchangeRate }: { date: Date; exchangeRate: number | null },
  currency: string,
  usdRate: ExchangeRateLookup
): { rate: number | null; warning: TaxWarning | null } {
  if (currency === 'BRL') return { rate: 1, warning: null }

  const official = currency === 'USD' ? usdRate(date) : null

  if (official !== null) return { rate: official, warning: null }

  return exchangeRate !== null
    ? { rate: exchangeRate, warning: TaxWarning.RATE_FALLBACK }
    : { rate: null, warning: TaxWarning.RATE_MISSING }
}

/**
 * Posição em 31/12 pelo custo de aquisição em reais. Parte do último valor
 * declarado até aquele ano e refaz só as operações seguintes; sem declaração,
 * parte do saldo inicial, que é considerado anterior a tudo.
 */
export function buildTaxPosition(
  { asset, currency, transactions, declared, usdRate }: TaxPositionInput,
  year: number
): TaxPositionResult {
  const warnings = new Set<TaxWarning>()
  const cutoff = endOfYearUtc(year)
  const base = declared
    .filter((item) => item.year <= year)
    .sort((a, b) => b.year - a.year)[0]

  let quantity = 0
  let cost: number | null = 0

  if (base) {
    quantity = base.quantity
    cost = base.costInBrl
  } else if (transactions.length === 0) {
    quantity = asset.quantity ?? 0

    if (quantity > 0) {
      warnings.add(TaxWarning.NO_TRANSACTIONS)

      if (currency !== 'BRL') {
        cost = null
        warnings.add(TaxWarning.MISSING_OPENING_RATE)
      } else if (asset.averagePrice === null) {
        cost = null
        warnings.add(TaxWarning.MISSING_COST)
      } else {
        cost = quantity * asset.averagePrice
      }
    }
  }

  const from = base ? endOfYearUtc(base.year) : null

  for (const transaction of sortTransactions(transactions)) {
    if (transaction.type === TransactionType.OPENING) {
      if (base) continue

      quantity = transaction.quantity ?? 0

      if (transaction.date > cutoff) warnings.add(TaxWarning.ESTIMATED_OPENING)

      if (currency === 'BRL') {
        cost = transaction.grossAmount
      } else if (transaction.exchangeRate !== null) {
        cost = transaction.grossAmount * transaction.exchangeRate
        warnings.add(TaxWarning.RATE_FALLBACK)
      } else {
        cost = null
        warnings.add(TaxWarning.MISSING_OPENING_RATE)
      }
      continue
    }

    if (transaction.date > cutoff) continue
    if (from && transaction.date <= from) continue

    const amount = quantityOf(transaction)

    switch (transaction.type) {
      case TransactionType.BUY:
      case TransactionType.BONUS: {
        const paid = transaction.grossAmount + transaction.fees
        quantity += amount

        // Bonificação sem custo atribuído não precisa de cotação
        if (paid === 0) break

        const { rate, warning } = resolveExchangeRate(
          transaction,
          currency,
          usdRate
        )
        if (warning) warnings.add(warning)
        cost = cost === null || rate === null ? null : cost + paid * rate
        break
      }

      case TransactionType.SELL:
        if (amount > quantity + TAX_QUANTITY_EPSILON) {
          warnings.add(TaxWarning.INCONSISTENT_SALE)
          quantity = 0
          break
        }

        if (cost !== null) cost -= quantity > 0 ? (cost * amount) / quantity : 0
        quantity -= amount
        break

      case TransactionType.SPLIT:
        quantity *= transaction.factor ?? 1
        break

      case TransactionType.REVERSE_SPLIT:
        quantity /= transaction.factor ?? 1
        break
    }

    if (quantity < TAX_QUANTITY_EPSILON) {
      quantity = 0
      cost = 0
    }
  }

  return {
    position: {
      quantity: Number(quantity.toFixed(8)),
      costInBrl: cost === null ? null : Math.round(cost * 100) / 100
    },
    warnings: [...warnings]
  }
}

function quantityOf(transaction: Transaction): number {
  return transaction.quantity ?? 0
}
