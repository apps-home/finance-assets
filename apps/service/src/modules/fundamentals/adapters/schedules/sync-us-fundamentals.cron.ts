import { Injectable, Logger } from '@nestjs/common'
import { Cron } from '@nestjs/schedule'

import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import { MarketAssetRepository } from '@/modules/assets/market-asset/domain/market-asset.repository'

import { SyncUsFundamentalsUseCase } from '../../application/use-cases/sync-us-fundamentals'
import { normalizeUsTicker } from '../../domain/us-ticker'

const HALF_DAY_MS = 12 * 60 * 60 * 1000

@Injectable()
export class SyncUsFundamentalsCron {
  private readonly logger = new Logger(SyncUsFundamentalsCron.name)

  constructor(
    private readonly marketAssetRepository: MarketAssetRepository,
    private readonly syncUsFundamentalsUseCase: SyncUsFundamentalsUseCase
  ) {}

  // Segunda a sexta às 21:30 (America/Sao_Paulo): depois do fechamento nos EUA
  // e longe do cron das 20h, que também chama o Yahoo. Preços de todas as ações
  // US em uso; balanços só os que passaram de 7 dias.
  @Cron('30 21 * * 1-5', { timeZone: 'America/Sao_Paulo' })
  async handleCron(): Promise<void> {
    try {
      const assets = await this.marketAssetRepository.findAllInUse()
      const tickers = assets
        .filter((asset) => asset.type === CategoryType.VARIABLE_US)
        .map((asset) => normalizeUsTicker(asset.ticker))

      await this.syncUsFundamentalsUseCase.execute([...new Set(tickers)], {
        quoteMaxAgeMs: HALF_DAY_MS,
        delayMs: 1_000
      })
    } catch (error) {
      this.logger.error(
        'Failed to sync US stock fundamentals',
        error instanceof Error ? error.stack : error
      )
    }
  }
}
