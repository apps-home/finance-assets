import { Injectable } from '@nestjs/common'

import { DomainJobPublisher } from '@/core/domain/queue/domain-job-publisher.interface'
import { JOBS, QUEUES } from '@/core/domain/queue/queue.constants'
import { AgentRunGateway } from '@/core/http/external/agent/agent-run.gateway'
import { type Either, left, right } from '@/core/utils/Either'

import { StockInsightRepository } from '../../domain/stock-insight.repository'
import { INSIGHT_DAILY_LIMIT_PER_USER } from '../../domain/stock-insight-policy'
import type { StockFundamentalsNotFoundError } from '../errors/stock-fundamentals-not-found.error'
import { StockInsightLimitError } from '../errors/stock-insight-limit.error'
import { StockInsightUnavailableError } from '../errors/stock-insight-unavailable.error'
import { GetStockAnalysisUseCase } from './get-stock-analysis'
import {
  loadStockInsightState,
  type StockInsightState
} from './stock-insight-state'

export interface StockInsightJobData {
  insightId: string
  /** Rodada da consulta (só no poll), para o id do job ser único */
  round?: number
}

type Response = Either<
  | StockInsightUnavailableError
  | StockInsightLimitError
  | StockFundamentalsNotFoundError,
  StockInsightState
>

const DAY_MS = 24 * 60 * 60 * 1000

/** Tentativas de começar o run quando o Hermes está fora do ar ou ocupado */
export const INSIGHT_START_ATTEMPTS = 5

@Injectable()
export class RequestStockInsightUseCase {
  constructor(
    private readonly repository: StockInsightRepository,
    private readonly agent: AgentRunGateway,
    private readonly getStockAnalysis: GetStockAnalysisUseCase,
    private readonly jobPublisher: DomainJobPublisher
  ) {}

  async execute(
    userId: string,
    rawTicker: string,
    { force = false }: { force?: boolean } = {},
    now = new Date()
  ): Promise<Response> {
    if (!this.agent.isEnabled()) {
      return left(new StockInsightUnavailableError())
    }

    const analysis = await this.getStockAnalysis.execute(rawTicker)

    if (analysis.isLeft()) {
      return left(analysis.value)
    }

    const { ticker, fetchedAt } = analysis.value
    const state = await loadStockInsightState(this.repository, ticker, now)

    // Já rodando, ou já existe uma análise válida: não pede outra
    if (state.pending || (state.done && !force)) {
      return right(state)
    }

    const requested = await this.repository.countRequestedSince(
      userId,
      new Date(now.getTime() - DAY_MS)
    )

    if (requested >= INSIGHT_DAILY_LIMIT_PER_USER) {
      return left(new StockInsightLimitError(INSIGHT_DAILY_LIMIT_PER_USER))
    }

    const insight = await this.repository.create({
      ticker,
      requestedByUserId: userId,
      fundamentalsFetchedAt: fetchedAt,
      requestedAt: now
    })

    await this.jobPublisher.publish<StockInsightJobData>(
      QUEUES.STOCK_INSIGHTS,
      JOBS.STOCK_INSIGHT.START,
      { insightId: insight.id },
      {
        jobId: `insight-start-${insight.id}`,
        attempts: INSIGHT_START_ATTEMPTS,
        backoff: { type: 'exponential', delay: 10_000 }
      }
    )

    return right(await loadStockInsightState(this.repository, ticker, now))
  }
}
