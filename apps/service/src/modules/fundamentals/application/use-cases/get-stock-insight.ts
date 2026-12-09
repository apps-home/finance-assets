import { Injectable } from '@nestjs/common'

import { AgentRunGateway } from '@/core/http/external/agent/agent-run.gateway'
import { type Either, right } from '@/core/utils/Either'

import { StockInsightRepository } from '../../domain/stock-insight.repository'
import {
  loadStockInsightState,
  type StockInsightState
} from './stock-insight-state'

type Response = Either<never, StockInsightState & { enabled: boolean }>

@Injectable()
export class GetStockInsightUseCase {
  constructor(
    private readonly repository: StockInsightRepository,
    private readonly agent: AgentRunGateway
  ) {}

  async execute(ticker: string, now = new Date()): Promise<Response> {
    const state = await loadStockInsightState(
      this.repository,
      ticker.trim().toUpperCase(),
      now
    )

    return right({ ...state, enabled: this.agent.isEnabled() })
  }
}
