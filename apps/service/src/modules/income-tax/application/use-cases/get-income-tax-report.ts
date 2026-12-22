import { Injectable } from '@nestjs/common'

import { PayloadError } from '@/core/domain/errors/payload-error'
import { ExchangeRateGateway } from '@/core/http/external/exchange-rate/exchange-rate.gateway'
import { Either, left, right } from '@/core/utils/Either'
import { startOfDayUtc } from '@/core/utils/utc-date'
import {
  AssetRepository,
  type AssetWithCategory
} from '@/modules/assets/asset/domain/asset.repository'
import {
  CATEGORY_TYPE_ORDER,
  CategoryType
} from '@/modules/assets/categories/domain/category.entity'
import { DividendRepository } from '@/modules/dividends/domain/dividend.repository'
import { TransactionRepository } from '@/modules/transactions/domain/transaction.repository'

import {
  createExchangeRateLookup,
  type ExchangeRateLookup
} from '../../domain/exchange-rate-lookup'
import {
  buildTaxAssetItem,
  type TaxAssetItem
} from '../../domain/tax-asset-item'
import { TaxDeclaredPositionRepository } from '../../domain/tax-declared-position.repository'
import {
  buildTaxIncome,
  type TaxIncomeEntry,
  type TaxIncomeReport
} from '../../domain/tax-income'
import { endOfYearUtc, TaxWarning } from '../../domain/tax-position'

export interface TaxAssetReference {
  assetId: string
  name: string
  ticker: string
  broker: string | null
}

export interface TaxCategoryTotal {
  categoryType: CategoryType
  previousCost: number
  currentCost: number
  /** Ativos sem custo em reais, que ficaram fora da soma */
  assetsWithoutCost: number
}

export interface IncomeTaxReport {
  /** Ano-calendário (a declaração é entregue no ano seguinte) */
  year: number
  /** O ano ainda não terminou */
  isPartial: boolean
  /** Alguma consulta da PTAX falhou */
  exchangeRateUnavailable: boolean
  totals: TaxCategoryTotal[]
  assets: TaxAssetItem[]
  /** Renda fixa: o saldo de 31/12 vem do informe do banco */
  fixedIncomeAssets: TaxAssetReference[]
  /** Desativados sem operações: não dá para saber quando saíram */
  unresolvedAssets: TaxAssetReference[]
  income: TaxIncomeReport
}

type GetIncomeTaxReportResponse = Either<PayloadError, IncomeTaxReport>

@Injectable()
export class GetIncomeTaxReportUseCase {
  constructor(
    private readonly assetRepository: AssetRepository,
    private readonly transactionRepository: TransactionRepository,
    private readonly dividendRepository: DividendRepository,
    private readonly declaredPositionRepository: TaxDeclaredPositionRepository,
    private readonly exchangeRateGateway: ExchangeRateGateway
  ) {}

  async execute(
    userId: string,
    year: number,
    now: Date = new Date()
  ): Promise<GetIncomeTaxReportResponse> {
    if (year > now.getUTCFullYear()) {
      return left(new PayloadError('The tax year cannot be in the future'))
    }

    const today = startOfDayUtc(now)
    const yearEnd = endOfYearUtc(year)

    const [assets, transactions, dividends, declared] = await Promise.all([
      this.assetRepository.list({ userId }),
      this.transactionRepository.list({ userId }),
      this.dividendRepository.list({
        userId,
        from: new Date(Date.UTC(year - 1, 11, 1)),
        // Proventos futuros já anunciados ainda não são renda
        to: yearEnd < today ? yearEnd : today
      }),
      this.declaredPositionRepository.list(userId)
    ])

    const foreignDates = [
      ...transactions
        .filter(({ category }) => category.currency === 'USD')
        .map(({ transaction }) => transaction.date),
      ...dividends
        .filter(({ category }) => category.currency === 'USD')
        .map(({ dividend }) => dividend.paymentDate)
    ].filter((date) => date <= yearEnd)

    const { usdRate, failed } = await this.loadUsdRates(foreignDates)

    const transactionsByAsset = Map.groupBy(
      transactions.map(({ transaction }) => transaction),
      (transaction) => transaction.assetId
    )
    const declaredByAsset = Map.groupBy(declared, (item) => item.assetId)

    const items: TaxAssetItem[] = []
    const fixedIncomeAssets: TaxAssetReference[] = []
    const unresolvedAssets: TaxAssetReference[] = []

    for (const { asset, category } of assets) {
      const assetTransactions = transactionsByAsset.get(asset.id) ?? []
      const assetDeclared = declaredByAsset.get(asset.id) ?? []

      if (category.type === CategoryType.FIXED) {
        fixedIncomeAssets.push(toReference(asset))
        continue
      }

      if (
        !asset.isActive &&
        assetTransactions.length === 0 &&
        assetDeclared.length === 0
      ) {
        if ((asset.quantity ?? 0) > 0) unresolvedAssets.push(toReference(asset))
        continue
      }

      const item = buildTaxAssetItem({
        asset,
        category,
        transactions: assetTransactions,
        declared: assetDeclared,
        usdRate,
        year
      })

      if (item) items.push(item)
    }

    flagDuplicates(items)
    items.sort(
      (a, b) =>
        CATEGORY_TYPE_ORDER[a.categoryType] -
          CATEGORY_TYPE_ORDER[b.categoryType] ||
        (a.ticker || a.name).localeCompare(b.ticker || b.name)
    )

    return right({
      year,
      isPartial: today <= yearEnd,
      exchangeRateUnavailable: failed,
      totals: sumByCategory(items),
      assets: items,
      fixedIncomeAssets,
      unresolvedAssets,
      income: buildTaxIncome(dividends as TaxIncomeEntry[], year, usdRate)
    })
  }

  private async loadUsdRates(
    dates: Date[]
  ): Promise<{ usdRate: ExchangeRateLookup; failed: boolean }> {
    const years = [...new Set(dates.map((date) => date.getUTCFullYear()))]
    const results = await Promise.all(
      years.map((year) => this.exchangeRateGateway.getUsdRates(year))
    )

    return {
      usdRate: createExchangeRateLookup(
        results.flatMap((rates) => rates ?? [])
      ),
      failed: results.includes(null)
    }
  }
}

function toReference(asset: AssetWithCategory['asset']): TaxAssetReference {
  return {
    assetId: asset.id,
    name: asset.name,
    ticker: asset.ticker,
    broker: asset.broker
  }
}

/** A Receita quer um item por ativo, somando as corretoras */
function flagDuplicates(items: TaxAssetItem[]) {
  const groups = Map.groupBy(
    items.filter((item) => item.ticker),
    (item) => `${item.categoryType}-${item.ticker.toUpperCase()}`
  )

  for (const group of groups.values()) {
    if (group.length < 2) continue

    for (const item of group) item.warnings.push(TaxWarning.DUPLICATE_TICKER)
  }
}

function sumByCategory(items: TaxAssetItem[]): TaxCategoryTotal[] {
  return [...Map.groupBy(items, (item) => item.categoryType)].map(
    ([categoryType, group]) => {
      const sum = (key: 'previous' | 'current') =>
        Math.round(
          group.reduce((total, item) => total + (item[key].costInBrl ?? 0), 0) *
            100
        ) / 100

      return {
        categoryType,
        previousCost: sum('previous'),
        currentCost: sum('current'),
        assetsWithoutCost: group.filter(
          ({ previous, current }) =>
            previous.costInBrl === null || current.costInBrl === null
        ).length
      }
    }
  )
}
