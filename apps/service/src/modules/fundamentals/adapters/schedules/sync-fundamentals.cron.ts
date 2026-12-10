import { Injectable, Logger } from '@nestjs/common'
import { Cron } from '@nestjs/schedule'

import { SyncFiiFundamentalsUseCase } from '../../application/use-cases/sync-fii-fundamentals'
import { SyncFundamentalsUseCase } from '../../application/use-cases/sync-fundamentals'

@Injectable()
export class SyncFundamentalsCron {
  private readonly logger = new Logger(SyncFundamentalsCron.name)
  private isRunning = false

  constructor(
    private readonly syncFundamentalsUseCase: SyncFundamentalsUseCase,
    private readonly syncFiiFundamentalsUseCase: SyncFiiFundamentalsUseCase
  ) {}

  // Segunda a sexta às 20:00 (America/Sao_Paulo), depois do fechamento e do
  // cron de cotações das 19h. Uma requisição traz todos os FIIs e outra, todas
  // as ações; em seguida o CAGR do lucro é renovado onde passou de 7 dias (uma
  // chamada por empresa).
  @Cron('0 20 * * 1-5', { timeZone: 'America/Sao_Paulo' })
  async handleCron(): Promise<void> {
    if (this.isRunning) {
      return
    }

    this.isRunning = true

    const now = new Date()

    try {
      // Nunca lança por falha do provider, e a de banco não impede as ações
      await this.syncFiiFundamentalsUseCase.execute(now).catch((error) => {
        this.logger.error(
          'Failed to sync FII fundamentals',
          error instanceof Error ? error.stack : error
        )
      })

      if (await this.syncFundamentalsUseCase.execute(now)) {
        await this.syncFundamentalsUseCase.syncProfitGrowth(now)
      }
    } catch (error) {
      this.logger.error(
        'Failed to sync stock fundamentals',
        error instanceof Error ? error.stack : error
      )
    } finally {
      this.isRunning = false
    }
  }
}
