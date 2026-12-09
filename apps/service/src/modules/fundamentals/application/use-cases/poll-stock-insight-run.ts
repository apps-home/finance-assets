import { Injectable, Logger } from '@nestjs/common'

import { DomainJobPublisher } from '@/core/domain/queue/domain-job-publisher.interface'
import { JOBS, QUEUES } from '@/core/domain/queue/queue.constants'
import {
  AgentRunGateway,
  type AgentRunState,
  AgentUnavailableError
} from '@/core/http/external/agent/agent-run.gateway'

import {
  type FinishStockInsight,
  StockInsightRepository
} from '../../domain/stock-insight.repository'
import {
  INSIGHT_DEADLINE_MS,
  INSIGHT_POLL_INTERVAL_MS,
  INSIGHT_TTL_MS
} from '../../domain/stock-insight-policy'
import { parseAgentOutput } from '../../domain/stock-insight-result'
import { NotifyStockInsightUseCase } from './notify-stock-insight'
import type { StockInsightJobData } from './request-stock-insight'

/** Consulta o run no agente; conclui a análise ou agenda a próxima consulta */
@Injectable()
export class PollStockInsightRunUseCase {
  private readonly logger = new Logger(PollStockInsightRunUseCase.name)

  constructor(
    private readonly repository: StockInsightRepository,
    private readonly agent: AgentRunGateway,
    private readonly jobPublisher: DomainJobPublisher,
    private readonly notify: NotifyStockInsightUseCase
  ) {}

  async execute(insightId: string, round = 1, now = new Date()): Promise<void> {
    const insight = await this.repository.findById(insightId)

    if (insight?.status !== 'PENDING') {
      return
    }

    if (!insight.runId) {
      await this.finish(insightId, {
        status: 'FAILED',
        error: 'A análise não foi iniciada. Tente de novo.',
        completedAt: now
      })
      return
    }

    const expired =
      now.getTime() - insight.requestedAt.getTime() >= INSIGHT_DEADLINE_MS

    let state: AgentRunState

    try {
      state = await this.agent.get(insight.runId)
    } catch (error) {
      if (error instanceof AgentUnavailableError && !expired) {
        await this.scheduleNext(insightId, round)
        return
      }

      this.logger.error(
        `Failed to read the insight run for ${insight.ticker}`,
        error instanceof Error ? error.message : error
      )
      await this.finish(insightId, {
        status: 'FAILED',
        error: 'Não foi possível consultar o agente de análise.',
        completedAt: now
      })
      return
    }

    switch (state.status) {
      case 'completed': {
        const parsed = parseAgentOutput(state.output ?? '')

        if (!parsed.ok) {
          this.logger.warn(
            `Insight run for ${insight.ticker} returned an invalid answer: ${parsed.error}`
          )
        }

        await this.finish(
          insightId,
          parsed.ok
            ? {
                status: 'DONE',
                result: parsed.result,
                completedAt: now,
                expiresAt: new Date(now.getTime() + INSIGHT_TTL_MS)
              }
            : {
                status: 'FAILED',
                error: 'O agente respondeu fora do formato esperado.',
                completedAt: now
              }
        )
        return
      }

      case 'failed':
      case 'not_found':
        await this.finish(insightId, {
          status: 'FAILED',
          error: 'O agente não conseguiu concluir a análise.',
          completedAt: now
        })
        return

      default:
        if (expired) {
          await this.agent.stop(insight.runId)
          await this.finish(insightId, {
            status: 'FAILED',
            error: 'A análise passou do tempo limite.',
            completedAt: now
          })
          return
        }

        await this.scheduleNext(insightId, round)
    }
  }

  private async scheduleNext(insightId: string, round: number) {
    const next = round + 1

    await this.jobPublisher.publish<StockInsightJobData>(
      QUEUES.STOCK_INSIGHTS,
      JOBS.STOCK_INSIGHT.POLL,
      { insightId, round: next },
      {
        delay: INSIGHT_POLL_INTERVAL_MS,
        jobId: `insight-poll-${insightId}-${next}`
      }
    )
  }

  private async finish(insightId: string, data: FinishStockInsight) {
    const finished = await this.repository.finish(insightId, data)

    if (finished) {
      await this.notify.execute(insightId, data.status)
    }
  }
}
