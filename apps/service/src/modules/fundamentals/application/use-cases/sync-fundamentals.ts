import { Injectable, Logger } from '@nestjs/common'

import { FundamentalsDataGateway } from '@/core/http/external/fundamentals/fundamentals-data.gateway'
import { ProfitHistoryGateway } from '@/core/http/external/fundamentals/profit-history.gateway'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import { MarketAssetRepository } from '@/modules/assets/market-asset/domain/market-asset.repository'

import { calcProfitCagr } from '../../domain/profit-cagr'
import { MIN_AVG_DAILY_LIQUIDITY } from '../../domain/screening-criteria'
import {
  type StockFundamentalsRecord,
  StockFundamentalsRepository
} from '../../domain/stock-fundamentals.repository'

/** Idade máxima do snapshot antes de buscar de novo na consulta */
export const FUNDAMENTALS_MAX_AGE_MS = 24 * 60 * 60 * 1000

/** O lucro anual muda uma vez por ano: renovar o CAGR toda semana basta */
export const PROFIT_GROWTH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

/** Evita martelar o provider quando ele está fora ou bloqueando */
const RETRY_COOLDOWN_MS = 60 * 60 * 1000

@Injectable()
export class SyncFundamentalsUseCase {
  private readonly logger = new Logger(SyncFundamentalsUseCase.name)
  private lastAttempt = 0
  private isSyncingProfitGrowth = false

  /** Intervalo entre chamadas ao Yahoo (uma por empresa) */
  requestDelayMs = 1_000

  constructor(
    private readonly repository: StockFundamentalsRepository,
    private readonly fundamentalsGateway: FundamentalsDataGateway,
    private readonly profitHistoryGateway: ProfitHistoryGateway,
    private readonly marketAssetRepository: MarketAssetRepository
  ) {}

  /**
   * Busca os indicadores da bolsa e grava o snapshot, mantendo o CAGR do
   * lucro já calculado. Devolve `false` se o provider falhou.
   */
  async execute(now = new Date()): Promise<boolean> {
    const items = await this.fundamentalsGateway.fetchAll()

    if (!items) {
      this.logger.warn('Could not sync stock fundamentals')
      return false
    }

    const previous = new Map(
      (await this.repository.listAll()).map((record) => [record.ticker, record])
    )

    await this.repository.replaceAll(
      items.map((item): StockFundamentalsRecord => {
        const old = previous.get(item.ticker)

        return {
          ...item,
          fetchedAt: now,
          profitCagr: old?.profitCagr ?? null,
          profitCagrYears: old?.profitCagrYears ?? null,
          profitCagrUpdatedAt: old?.profitCagrUpdatedAt ?? null
        }
      })
    )

    this.logger.log(`Synced fundamentals of ${items.length} stocks`)
    return true
  }

  /**
   * Calcula o CAGR do lucro (Yahoo, uma chamada por empresa) das ações com
   * liquidez mínima e das usadas no catálogo (carteira, wishlist, alertas),
   * só onde o valor não existe ou passou de 7 dias. Ações da mesma empresa
   * (PETR3/PETR4, TAEE3/TAEE11) compartilham o lucro e recebem o mesmo CAGR.
   */
  async syncProfitGrowth(now = new Date()): Promise<number> {
    if (this.isSyncingProfitGrowth) {
      return 0
    }

    this.isSyncingProfitGrowth = true

    try {
      const records = await this.repository.listAll()
      const inUse = new Set(
        (await this.marketAssetRepository.findAllInUse())
          .filter((item) => item.type === CategoryType.VARIABLE_BR)
          .map((item) => item.ticker.toUpperCase())
      )

      const stale = records.filter(
        (record) =>
          ((record.avgDailyLiquidity ?? 0) >= MIN_AVG_DAILY_LIQUIDITY ||
            inUse.has(record.ticker)) &&
          (!record.profitCagrUpdatedAt ||
            now.getTime() - record.profitCagrUpdatedAt.getTime() >
              PROFIT_GROWTH_MAX_AGE_MS)
      )

      let updated = 0

      for (const [root, group] of groupByCompany(stale)) {
        // A ação mais líquida da empresa é a que o Yahoo mais provavelmente tem
        const [reference] = [...group].sort(
          (a, b) => (b.avgDailyLiquidity ?? 0) - (a.avgDailyLiquidity ?? 0)
        )
        const series = await this.profitHistoryGateway.fetchAnnualNetIncome(
          reference.ticker
        )

        // Falha do provider: tenta de novo na próxima execução
        if (series) {
          const growth = calcProfitCagr(series)

          await this.repository.updateProfitGrowth(
            records
              .filter((record) => companyOf(record.ticker) === root)
              .map((record) => record.ticker),
            {
              profitCagr: growth?.cagr ?? null,
              profitCagrYears: growth?.years ?? null,
              profitCagrUpdatedAt: now
            }
          )
          updated++
        }

        await this.wait()
      }

      if (updated > 0) {
        this.logger.log(`Updated profit growth of ${updated} companies`)
      }

      return updated
    } catch (error) {
      this.logger.error(
        'Failed to sync profit growth',
        error instanceof Error ? error.stack : error
      )
      return 0
    } finally {
      this.isSyncingProfitGrowth = false
    }
  }

  /**
   * Sincroniza na hora da consulta se o snapshot não existe ou passou de 24h.
   * Falhas não propagam: a consulta segue com o snapshot que houver e tenta de
   * novo depois do cooldown. O CAGR do lucro roda em segundo plano, porque
   * leva alguns minutos.
   */
  async ensureFresh(now = Date.now()): Promise<void> {
    const latest = await this.repository.latestFetchedAt()

    if (latest && now - latest.getTime() < FUNDAMENTALS_MAX_AGE_MS) {
      return
    }

    if (now - this.lastAttempt < RETRY_COOLDOWN_MS) {
      return
    }

    this.lastAttempt = now

    try {
      const synced = await this.execute(new Date(now))

      if (synced) {
        void this.syncProfitGrowth(new Date(now))
      }
    } catch (error) {
      this.logger.error(
        'Failed to sync stock fundamentals',
        error instanceof Error ? error.stack : error
      )
    }
  }

  private wait(): Promise<void> {
    return this.requestDelayMs > 0
      ? new Promise((resolve) => setTimeout(resolve, this.requestDelayMs))
      : Promise.resolve()
  }
}

/** Código do emissor na B3: as 4 letras iniciais do ticker */
function companyOf(ticker: string): string {
  return ticker.slice(0, 4)
}

function groupByCompany(
  records: StockFundamentalsRecord[]
): Map<string, StockFundamentalsRecord[]> {
  const groups = new Map<string, StockFundamentalsRecord[]>()

  for (const record of records) {
    const root = companyOf(record.ticker)
    groups.set(root, [...(groups.get(root) ?? []), record])
  }

  return groups
}
