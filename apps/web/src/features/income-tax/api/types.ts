import type { CategoryType } from '@/features/categories/api/types'
import type { DividendType } from '@/features/dividends/api/types'
import type { TransactionType } from '@/features/transactions/api/types'

/** O que fazer com o ativo na ficha Bens e Direitos */
export type TaxAssetStatus =
  | 'INCLUDE'
  | 'UPDATE'
  | 'UNCHANGED'
  | 'CLOSE'
  | 'BOUGHT_AND_SOLD'

/** O que conferir antes de copiar o valor do ativo */
export type TaxWarning =
  | 'ESTIMATED_OPENING'
  | 'NO_TRANSACTIONS'
  | 'MISSING_COST'
  | 'MISSING_OPENING_RATE'
  | 'RATE_FALLBACK'
  | 'RATE_MISSING'
  | 'INCONSISTENT_SALE'
  | 'QUANTITY_MISMATCH'
  | 'DUPLICATE_TICKER'

/** Posição em 31/12; custo null quando não dá para saber em reais */
export interface TaxPosition {
  quantity: number
  costInBrl: number | null
}

export interface TaxOperation {
  date: string
  type: TransactionType
  quantity: number | null
  factor: number | null
  amount: number
  exchangeRate: number | null
  amountInBrl: number | null
}

export interface TaxAssetReference {
  assetId: string
  name: string
  ticker: string
  broker: string | null
}

export interface TaxAssetItem extends TaxAssetReference {
  categoryType: CategoryType
  currency: string
  status: TaxAssetStatus
  previous: TaxPosition
  current: TaxPosition
  /** Preenchido quando o valor do ano anterior foi informado pelo usuário */
  declaredPreviousId: string | null
  suggestedGroup: string | null
  suggestedCode: string | null
  /** Texto pronto para o campo "Discriminação" */
  description: string
  operations: TaxOperation[]
  warnings: TaxWarning[]
}

export interface TaxCategoryTotal {
  categoryType: CategoryType
  previousCost: number
  currentCost: number
  assetsWithoutCost: number
}

export type TaxIncomeKind =
  | 'DIVIDEND'
  | 'FII_INCOME'
  | 'JCP'
  | 'FOREIGN'
  | 'OTHER'

/** Valores em reais; `missing*` e `fallback*` contam o que conferir */
export interface TaxIncomeRow {
  assetId: string
  name: string
  ticker: string
  currency: string
  gross: number
  tax: number
  net: number
  entries: number
  syncedEntries: number
  missingTaxes: number
  missingRates: number
  fallbackRates: number
}

export interface TaxIncomeSection {
  kind: TaxIncomeKind
  suggestedCode: string | null
  gross: number
  tax: number
  net: number
  rows: TaxIncomeRow[]
}

export interface HighDividendMonth {
  company: string
  month: number
  amount: number
}

export interface DividendToCheck {
  dividendId: string
  ticker: string
  name: string
  type: DividendType
  paymentDate: string
  amount: number
  currency: string
}

export interface TaxIncomeReport {
  sections: TaxIncomeSection[]
  highDividendMonths: HighDividendMonth[]
  dividendsToCheck: DividendToCheck[]
}

export interface IncomeTaxReport {
  /** Ano-base; a declaração é entregue no ano seguinte */
  year: number
  isPartial: boolean
  exchangeRateUnavailable: boolean
  totals: TaxCategoryTotal[]
  assets: TaxAssetItem[]
  fixedIncomeAssets: TaxAssetReference[]
  unresolvedAssets: TaxAssetReference[]
  income: TaxIncomeReport
}

export interface SaveDeclaredPositionDTO {
  assetId: string
  year: number
  quantity: number
  costInBrl: number
}
