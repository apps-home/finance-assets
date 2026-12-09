import { Injectable, Logger } from '@nestjs/common'

import { DomainNotifier } from '@/core/domain/notifications/domain-notifier.interface'
import { NOTIFICATION_WORKFLOWS } from '@/core/domain/notifications/notification.constants'

import { StockInsightRepository } from '../../domain/stock-insight.repository'
import { buildStockInsightNotification } from '../../domain/stock-insight-notification'

/** Avisa quem pediu que a análise terminou (pronta ou com falha). Nunca lança. */
@Injectable()
export class NotifyStockInsightUseCase {
  private readonly logger = new Logger(NotifyStockInsightUseCase.name)

  constructor(
    private readonly repository: StockInsightRepository,
    private readonly notifier: DomainNotifier
  ) {}

  async execute(insightId: string, status: 'DONE' | 'FAILED'): Promise<void> {
    const insight = await this.repository.findById(insightId)

    if (!insight) {
      return
    }

    const result = await this.notifier.send({
      workflow: NOTIFICATION_WORKFLOWS.STOCK_INSIGHT_READY,
      to: { subscriberId: insight.requestedByUserId },
      payload: buildStockInsightNotification(insight, status),
      transactionId: `stock-insight-${insight.id}`
    })

    if (result === 'failed') {
      this.logger.warn(
        `Stock insight ${insight.id} (${insight.ticker}) finished, but the notification failed.`
      )
    }
  }
}
