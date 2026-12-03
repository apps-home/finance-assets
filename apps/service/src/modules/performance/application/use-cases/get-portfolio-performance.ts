import { Injectable } from '@nestjs/common'

import { BenchmarkType } from '@/core/http/external/benchmark/benchmark-data.gateway'
import { Either, right } from '@/core/utils/Either'
import { addMonths, type MonthRef, monthIndex } from '@/core/utils/month'
import {
  type Category,
  CategoryType
} from '@/modules/assets/categories/domain/category.entity'
import { CategoryRepository } from '@/modules/assets/categories/domain/category.repository'
import { Budget } from '@/modules/budgets/domain/budget.entity'
import { BudgetRepository } from '@/modules/budgets/domain/budget.repository'

import { BenchmarkReturnRepository } from '../../domain/benchmark-return.repository'
import { CATEGORY_BENCHMARK } from '../../domain/category-benchmark'
import { fillEstimatedContributions } from '../../domain/estimated-contribution'
import {
  type BenchmarkedPeriod,
  buildPerformance,
  buildPortfolioReturns,
  type MonthlyReturn,
  type PerformanceResult,
  summarizeAgainstBenchmark
} from '../../domain/performance-calculator'
import {
  isCategoryInScope,
  type PerformanceScope
} from '../../domain/performance-scope'
import { SyncBenchmarksUseCase } from './sync-benchmarks'

export interface PortfolioPerformanceParams {
  from?: MonthRef
  to?: MonthRef
  /** Padrão: todas as categorias */
  scope?: PerformanceScope
}

export interface CategoryPerformance {
  categoryId: string
  name: string
  type: CategoryType
  /** Saldo do mês mais recente da categoria, em R$ */
  latestAmount: number
  benchmark: BenchmarkType
  periods: BenchmarkedPeriod[]
}

export interface PortfolioPerformance extends PerformanceResult {
  /** Uma linha por categoria do escopo, da maior para a menor */
  byCategory: CategoryPerformance[]
}

type GetPortfolioPerformanceResponse = Either<Error, PortfolioPerformance>

function toReturns(
  budgets: Budget[],
  estimableCategoryIds: Set<string>,
  cdiByMonth: Map<number, number>
): MonthlyReturn[] {
  // Valores já estão em R$ (amount é convertido na gravação). Aporte e
  // proventos são informados em R$ pelo usuário; na renda fixa em R$, o aporte
  // não informado é estimado pelo CDI do mês.
  return buildPortfolioReturns(
    fillEstimatedContributions(
      budgets.map((budget) => ({
        categoryId: budget.categoryId,
        year: budget.year,
        month: budget.month,
        amount: budget.amount,
        contribution: budget.contributionAmount ?? null,
        dividends: budget.dividendAmount ?? 0,
        estimable: estimableCategoryIds.has(budget.categoryId)
      })),
      cdiByMonth
    )
  )
}

/** Renda fixa em R$: o saldo sem aporte informado é suposto render o CDI */
function acceptsEstimatedContribution(category: Category): boolean {
  return category.type === CategoryType.FIXED && category.currency === 'BRL'
}

@Injectable()
export class GetPortfolioPerformanceUseCase {
  constructor(
    private readonly budgetRepository: BudgetRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly benchmarkRepository: BenchmarkReturnRepository,
    private readonly syncBenchmarks: SyncBenchmarksUseCase
  ) {}

  async execute(
    userId: string,
    { from, to, scope = 'all' }: PortfolioPerformanceParams = {}
  ): Promise<GetPortfolioPerformanceResponse> {
    const [allBudgets, allCategories] = await Promise.all([
      this.budgetRepository.list({ userId }),
      this.categoryRepository.list({ userId })
    ])

    const categories = allCategories.filter((category) =>
      isCategoryInScope(category.type, scope)
    )
    const categoryIds = new Set(categories.map((category) => category.id))
    const budgets = allBudgets.filter((budget) =>
      categoryIds.has(budget.categoryId)
    )

    const inRange = (item: MonthRef) =>
      (!from || monthIndex(item) >= monthIndex(from)) &&
      (!to || monthIndex(item) <= monthIndex(to))

    const latestOf = <T extends MonthRef>(months: T[]): T =>
      months.reduce((a, b) => (monthIndex(a) >= monthIndex(b) ? a : b))
    const earliestOf = <T extends MonthRef>(months: T[]): T =>
      months.reduce((a, b) => (monthIndex(a) <= monthIndex(b) ? a : b))

    if (budgets.length === 0) {
      return right(emptyPerformance())
    }

    // O primeiro retorno possível é o mês seguinte ao primeiro registro
    const firstRecord = addMonths(earliestOf(budgets), 1)
    const first =
      from && monthIndex(from) > monthIndex(firstRecord) ? from : firstRecord
    const latestRecord = latestOf(budgets)
    const lastCandidate =
      to && monthIndex(to) < monthIndex(latestRecord) ? to : latestRecord

    if (monthIndex(first) > monthIndex(lastCandidate)) {
      return right(emptyPerformance())
    }

    // Os benchmarks vêm antes dos retornos: o CDI estima o aporte da renda fixa
    await this.syncBenchmarks.ensureCovered({
      year: first.year,
      month: first.month
    })

    const stored = await this.benchmarkRepository.list({
      from: first,
      to: lastCandidate
    })

    const byBenchmark = (benchmark: BenchmarkType): MonthlyReturn[] =>
      stored
        .filter((item) => item.benchmark === benchmark)
        .map((item) => ({
          year: item.year,
          month: item.month,
          value: item.returnPct
        }))

    const cdiByMonth = new Map(
      byBenchmark(BenchmarkType.CDI).map((item) => [
        monthIndex(item),
        item.value
      ])
    )
    const estimableCategoryIds = new Set(
      categories.filter(acceptsEstimatedContribution).map((c) => c.id)
    )
    const returnsOf = (items: Budget[]) =>
      toReturns(items, estimableCategoryIds, cdiByMonth).filter(inRange)

    const portfolioReturns = returnsOf(budgets)

    // Cada categoria sozinha: um mês descartado na carteira consolidada (falta
    // registro de outra categoria) continua valendo para a própria categoria
    const categoryReturns = categories.flatMap((category) => {
      const own = budgets.filter((budget) => budget.categoryId === category.id)
      const returns = returnsOf(own)

      return returns.length === 0 ? [] : [{ category, own, returns }]
    })

    const allMonths = [
      ...portfolioReturns,
      ...categoryReturns.flatMap((item) => item.returns)
    ]

    if (allMonths.length === 0) {
      return right(emptyPerformance())
    }

    // A tabela por categoria termina no mesmo mês da carteira consolidada:
    // um mês fechado só em parte das categorias ainda não entra em nenhuma
    const last =
      portfolioReturns.length > 0
        ? latestOf(portfolioReturns)
        : latestOf(allMonths)
    const upToLast = (item: MonthRef) => monthIndex(item) <= monthIndex(last)

    const byCategory = categoryReturns
      .flatMap(({ category, own, returns }) => {
        const windowed = returns.filter(upToLast)

        if (windowed.length === 0) {
          return []
        }

        // Saldo no fim da janela, não de um mês posterior ainda incompleto
        const latest = latestOf(own.filter(upToLast))

        return [{ category, returns: windowed, latestAmount: latest.amount }]
      })
      .map(({ category, returns, latestAmount }) => {
        const benchmark = CATEGORY_BENCHMARK[category.type]

        return {
          categoryId: category.id,
          name: category.name,
          type: category.type,
          latestAmount,
          benchmark,
          periods: summarizeAgainstBenchmark(
            returns,
            byBenchmark(benchmark),
            last
          )
        }
      })
      .sort((a, b) => b.latestAmount - a.latestAmount)

    return right({
      ...buildPerformance(portfolioReturns, {
        cdi: byBenchmark(BenchmarkType.CDI),
        ibov: byBenchmark(BenchmarkType.IBOV),
        sp500: byBenchmark(BenchmarkType.SP500_BRL)
      }),
      byCategory
    })
  }
}

function emptyPerformance(): PortfolioPerformance {
  return {
    ...buildPerformance([], { cdi: [], ibov: [], sp500: [] }),
    byCategory: []
  }
}
