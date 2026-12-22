import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import { TransactionType } from '@/modules/transactions/domain/transaction.entity'

import type { TaxOperation } from './tax-asset-item'
import type { TaxPosition } from './tax-position'

export interface TaxDescriptionInput {
  name: string
  ticker: string
  broker: string | null
  categoryType: CategoryType
  currency: string
  year: number
  current: TaxPosition
  operations: TaxOperation[]
}

const UNIT_LABELS: Record<CategoryType, [one: string, many: string]> = {
  [CategoryType.VARIABLE_BR]: ['ação', 'ações'],
  [CategoryType.VARIABLE_US]: ['ação', 'ações'],
  [CategoryType.FII]: ['cota', 'cotas'],
  [CategoryType.CRYPTO]: ['unidade', 'unidades'],
  [CategoryType.FIXED]: ['unidade', 'unidades']
}

const OPERATION_LABELS: Record<TransactionType, string> = {
  [TransactionType.OPENING]: 'saldo inicial',
  [TransactionType.BUY]: 'compra',
  [TransactionType.SELL]: 'venda',
  [TransactionType.SPLIT]: 'desdobramento',
  [TransactionType.REVERSE_SPLIT]: 'grupamento',
  [TransactionType.BONUS]: 'bonificação'
}

function formatNumber(value: number, min: number, max: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: min,
    maximumFractionDigits: max
  })
}

const formatQuantity = (value: number) => formatNumber(value, 0, 8)
const formatMoney = (value: number, currency: string) =>
  `${currency === 'BRL' ? 'R$' : currency === 'USD' ? 'US$' : currency} ${formatNumber(value, 2, 2)}`

function formatDay(date: Date): string {
  const [year, month, day] = date.toISOString().slice(0, 10).split('-')

  return `${day}/${month}/${year}`
}

function describeOperation(operation: TaxOperation, currency: string): string {
  const head = `${OPERATION_LABELS[operation.type]} em ${formatDay(operation.date)}`

  if (operation.quantity === null) {
    return `${head}, proporção ${formatQuantity(operation.factor ?? 1)}`
  }

  const base = `${head} de ${formatQuantity(operation.quantity)} por ${formatMoney(operation.amount, currency)}`

  if (operation.exchangeRate === null || operation.amountInBrl === null) {
    return base
  }

  return `${base} (câmbio ${formatNumber(operation.exchangeRate, 4, 4)} = ${formatMoney(operation.amountInBrl, 'BRL')})`
}

/**
 * Texto do campo "Discriminação". Para investimento no exterior a Receita pede
 * data, valor em moeda estrangeira e câmbio de cada aplicação do ano.
 */
export function describeTaxAsset(input: TaxDescriptionInput): string {
  const { current, currency, year } = input
  // O ponto final de "Apple Inc." vem do próprio texto
  const name = input.name.trim().replace(/\.$/, '')
  const label = input.ticker ? `${input.ticker} - ${name}` : name
  const broker = input.broker ? ` Corretora: ${input.broker}.` : ''
  const [one, many] = UNIT_LABELS[input.categoryType]

  const position =
    current.quantity === 0
      ? `${label}. Posição zerada em ${year}.`
      : `${formatQuantity(current.quantity)} ${current.quantity === 1 ? one : many} de ${label}.` +
        (current.costInBrl === null
          ? ''
          : ` Custo médio de ${formatMoney(current.costInBrl / current.quantity, 'BRL')}.`)

  const operations =
    currency !== 'BRL' && input.operations.length > 0
      ? ` Em ${year}: ${input.operations
          .map((operation) => describeOperation(operation, currency))
          .join('; ')}.`
      : ''

  return `${position}${broker}${operations}`
}
