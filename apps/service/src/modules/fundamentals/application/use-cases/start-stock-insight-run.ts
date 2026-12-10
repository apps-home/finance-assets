import { Injectable, Logger } from '@nestjs/common'

import { DomainJobPublisher } from '@/core/domain/queue/domain-job-publisher.interface'
import { JOBS, QUEUES } from '@/core/domain/queue/queue.constants'
import {
  AgentRunGateway,
  AgentUnavailableError
} from '@/core/http/external/agent/agent-run.gateway'

import { buildComplementaryIndicators } from '../../domain/complementary-indicators'
import {
  buildInsightInput,
  INSIGHT_INSTRUCTIONS
} from '../../domain/insight-prompt'
import { screenStock } from '../../domain/screen-stock'
import { StockFundamentalsRepository } from '../../domain/stock-fundamentals.repository'
import { StockInsightRepository } from '../../domain/stock-insight.repository'
import { INSIGHT_POLL_INTERVAL_MS } from '../../domain/stock-insight-policy'
import { NotifyStockInsightUseCase } from './notify-stock-insight'
import type { StockInsightJobData } from './request-stock-insight'

/**
 * Começa o run no agente e agenda a primeira consulta. Idempotente: a chave do
 * run é o id da análise, então repetir o job devolve o mesmo run.
 */
@Injectable()
export class StartStockInsightRunUseCase {
  private readonly logger = new Logger(StartStockInsightRunUseCase.name)

  constructor(
    private readonly repository: StockInsightRepository,
    private readonly fundamentalsRepository: StockFundamentalsRepository,
    private readonly agent: AgentRunGateway,
    private readonly jobPublisher: DomainJobPublisher,
    private readonly notify: NotifyStockInsightUseCase
  ) {}

  async execute(
    insightId: string,
    { isLastAttempt = true }: { isLastAttempt?: boolean } = {},
    now = new Date()
  ): Promise<void> {
    const insight = await this.repository.findById(insightId)

    if (insight?.status !== 'PENDING') {
      return
    }

    if (!insight.runId) {
      const [record] = await this.fundamentalsRepository.findByTickers([
        insight.ticker
      ])

      if (!record) {
        await this.fail(insightId, 'Sem indicadores para esta ação', now)
        return
      }

      try {
        const { runId } = await this.agent.start({
          key: `finance-assets-insight-${insight.id}`,
          sessionId: `finance-assets:insight:${insight.id}`,
          instructions: INSIGHT_INSTRUCTIONS,
          input: buildInsightInput({
            ...record,
            // Fixa entre tentativas: o agente recusa a mesma chave com outro texto
            requestedAt: insight.requestedAt,
            screening: screenStock(record),
            complementary: buildComplementaryIndicators(record)
          })
        })

        await this.repository.setRunId(insight.id, runId)
      } catch (error) {
        if (error instanceof AgentUnavailableError && !isLastAttempt) {
          // O BullMQ tenta de novo com backoff
          throw error
        }

        this.logger.error(
          `Failed to start the insight run for ${insight.ticker}`,
          error instanceof Error ? error.message : error
        )
        await this.fail(
          insightId,
          'O agente de análise está indisponível. Tente mais tarde.',
          now
        )
        return
      }
    }

    await this.jobPublisher.publish<StockInsightJobData>(
      QUEUES.STOCK_INSIGHTS,
      JOBS.STOCK_INSIGHT.POLL,
      { insightId, round: 1 },
      { delay: INSIGHT_POLL_INTERVAL_MS, jobId: `insight-poll-${insightId}-1` }
    )
  }

  private async fail(insightId: string, error: string, now: Date) {
    const finished = await this.repository.finish(insightId, {
      status: 'FAILED',
      error,
      completedAt: now
    })

    if (finished) {
      await this.notify.execute(insightId, 'FAILED')
    }
  }
}
