import { Injectable, Logger } from '@nestjs/common'
import { Cron } from '@nestjs/schedule'

import { SyncFundamentalsUseCase } from '../../application/use-cases/sync-fundamentals'

@Injectable()
export class SyncFundamentalsCron {
  private readonly logger = new Logger(SyncFundamentalsCron.name)
  private isRunning = false

  constructor(
    private readonly syncFundamentalsUseCase: SyncFundamentalsUseCase
  ) {}

  // Segunda a sexta às 20:00 (America/Sao_Paulo), depois do fechamento e do
  // cron de cotações das 19h. Uma requisição traz a bolsa inteira; em seguida
  // o CAGR do lucro é renovado onde passou de 7 dias (uma chamada por empresa).
  @Cron('0 20 * * 1-5', { timeZone: 'America/Sao_Paulo' })
  async handleCron(): Promise<void> {
    if (this.isRunning) {
      return
    }

    this.isRunning = true

    try {
      const now = new Date()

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
