import type { Asset } from '@/modules/assets/asset/domain/asset.entity'
import {
  type CategorySummary,
  CategoryType
} from '@/modules/assets/categories/domain/category.entity'
import { sortTransactions } from '@/modules/transactions/domain/position'
import {
  type Transaction,
  TransactionType
} from '@/modules/transactions/domain/transaction.entity'

import type { ExchangeRateLookup } from './exchange-rate-lookup'
import type { TaxDeclaredPosition } from './tax-declared-position.entity'
import { describeTaxAsset } from './tax-description'
import {
  buildTaxPosition,
  resolveExchangeRate,
  TAX_QUANTITY_EPSILON,
  type TaxPosition,
  TaxWarning
} from './tax-position'

/** O que fazer com o ativo na ficha Bens e Direitos */
export enum TaxAssetStatus {
  /** Não estava em 31/12 do ano anterior: item novo */
  INCLUDE = 'INCLUDE',
  /** Já estava e mudou no ano */
  UPDATE = 'UPDATE',
  UNCHANGED = 'UNCHANGED',
  /** Zerado no ano: a situação atual fica em R$ 0,00 */
  CLOSE = 'CLOSE',
  /** Comprado e vendido dentro do ano */
  BOUGHT_AND_SOLD = 'BOUGHT_AND_SOLD'
}

export interface TaxOperation {
  date: Date
  type: TransactionType
  quantity: number | null
  factor: number | null
  /** Com taxas (compra soma, venda desconta), na moeda da categoria */
  amount: number
  exchangeRate: number | null
  amountInBrl: number | null
}

export interface TaxAssetItem {
  assetId: string
  name: string
  ticker: string
  broker: string | null
  categoryType: CategoryType
  currency: string
  status: TaxAssetStatus
  previous: TaxPosition
  current: TaxPosition
  /** Valor de 31/12 do ano anterior informado pelo usuário */
  declaredPreviousId: string | null
  /** Sugestão; null quando o ticker não permite saber */
  suggestedGroup: string | null
  suggestedCode: string | null
  description: string
  operations: TaxOperation[]
  warnings: TaxWarning[]
}

export interface TaxAssetInput {
  asset: Asset
  category: CategorySummary
  transactions: Transaction[]
  declared: TaxDeclaredPosition[]
  usdRate: ExchangeRateLookup
  year: number
}

/** Final 11 também é de unit e ETF; 31 a 35 e 39 são BDRs */
const AMBIGUOUS_BR_TICKER = /(?:11|3[1-59])$/

function suggestCode(
  type: CategoryType,
  ticker: string
): { suggestedGroup: string | null; suggestedCode: string | null } {
  switch (type) {
    case CategoryType.VARIABLE_BR:
      return AMBIGUOUS_BR_TICKER.test(ticker)
        ? { suggestedGroup: null, suggestedCode: null }
        : { suggestedGroup: '03', suggestedCode: '01' }
    case CategoryType.VARIABLE_US:
      return { suggestedGroup: '03', suggestedCode: '01' }
    case CategoryType.FII:
      return { suggestedGroup: '07', suggestedCode: '03' }
    case CategoryType.CRYPTO:
      return { suggestedGroup: '08', suggestedCode: null }
    default:
      return { suggestedGroup: null, suggestedCode: null }
  }
}

function getStatus(
  previous: TaxPosition,
  current: TaxPosition,
  hasOperations: boolean
): TaxAssetStatus | null {
  if (previous.quantity === 0 && current.quantity === 0) {
    return hasOperations ? TaxAssetStatus.BOUGHT_AND_SOLD : null
  }
  if (previous.quantity === 0) return TaxAssetStatus.INCLUDE
  if (current.quantity === 0) return TaxAssetStatus.CLOSE

  const sameQuantity =
    Math.abs(previous.quantity - current.quantity) <= TAX_QUANTITY_EPSILON
  const sameCost =
    previous.costInBrl === null || current.costInBrl === null
      ? !hasOperations
      : previous.costInBrl === current.costInBrl

  return sameQuantity && sameCost
    ? TaxAssetStatus.UNCHANGED
    : TaxAssetStatus.UPDATE
}

function toOperation(
  transaction: Transaction,
  currency: string,
  usdRate: ExchangeRateLookup
): TaxOperation {
  const amount =
    transaction.type === TransactionType.SELL
      ? transaction.grossAmount - transaction.fees
      : transaction.grossAmount + transaction.fees
  const { rate } = resolveExchangeRate(transaction, currency, usdRate)

  return {
    date: transaction.date,
    type: transaction.type,
    quantity: transaction.quantity,
    factor: transaction.factor,
    amount: Math.round(amount * 100) / 100,
    exchangeRate: currency === 'BRL' ? null : rate,
    amountInBrl: rate === null ? null : Math.round(amount * rate * 100) / 100
  }
}

/** Linha de Bens e Direitos do ativo; null quando ele não entra no ano */
export function buildTaxAssetItem({
  asset,
  category,
  transactions,
  declared,
  usdRate,
  year
}: TaxAssetInput): TaxAssetItem | null {
  const { currency, type } = category
  const input = { asset, currency, transactions, declared, usdRate }

  const previous = buildTaxPosition(input, year - 1)
  const current = buildTaxPosition(input, year)

  const operations = sortTransactions(transactions)
    .filter(
      (transaction) =>
        transaction.type !== TransactionType.OPENING &&
        transaction.date.getUTCFullYear() === year
    )
    .map((transaction) => toOperation(transaction, currency, usdRate))

  const status = getStatus(
    previous.position,
    current.position,
    operations.length > 0
  )

  if (!status) return null

  const warnings = new Set([...previous.warnings, ...current.warnings])

  // Sem valor declarado, o cadastro já é a soma das operações
  if (declared.length > 0) {
    const latest = buildTaxPosition(input, 9999).position.quantity

    if (Math.abs(latest - (asset.quantity ?? 0)) > 1e-6) {
      warnings.add(TaxWarning.QUANTITY_MISMATCH)
    }
  }

  return {
    assetId: asset.id,
    name: asset.name,
    ticker: asset.ticker,
    broker: asset.broker,
    categoryType: type,
    currency,
    status,
    previous: previous.position,
    current: current.position,
    declaredPreviousId:
      declared.find((item) => item.year === year - 1)?.id ?? null,
    ...suggestCode(type, asset.ticker),
    description: describeTaxAsset({
      name: asset.name,
      ticker: asset.ticker,
      broker: asset.broker,
      categoryType: type,
      currency,
      year,
      current: current.position,
      operations
    }),
    operations,
    warnings: [...warnings]
  }
}
