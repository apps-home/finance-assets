import { makeStockFundamentals } from '@test/factories/make-stock-fundamentals'
import { InMemoryStockFundamentalsRepository } from '@test/repositories/in-memory-stock-fundamentals.repository'
import { InMemoryStockInsightRepository } from '@test/repositories/in-memory-stock-insight.repository'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DomainNotifier } from '@/core/domain/notifications/domain-notifier.interface'
import { DomainJobPublisher } from '@/core/domain/queue/domain-job-publisher.interface'
import { JOBS, QUEUES } from '@/core/domain/queue/queue.constants'
import {
  AgentRunGateway,
  type AgentRunState,
  AgentUnavailableError
} from '@/core/http/external/agent/agent-run.gateway'

import {
  INSIGHT_DAILY_LIMIT_PER_USER,
  INSIGHT_DEADLINE_MS,
  INSIGHT_TTL_MS
} from '../../domain/stock-insight-policy'
import { StockFundamentalsNotFoundError } from '../errors/stock-fundamentals-not-found.error'
import { StockInsightLimitError } from '../errors/stock-insight-limit.error'
import { StockInsightUnavailableError } from '../errors/stock-insight-unavailable.error'
import { GetStockAnalysisUseCase } from './get-stock-analysis'
import { GetStockInsightUseCase } from './get-stock-insight'
import { NotifyStockInsightUseCase } from './notify-stock-insight'
import { PollStockInsightRunUseCase } from './poll-stock-insight-run'
import { RequestStockInsightUseCase } from './request-stock-insight'
import { StartStockInsightRunUseCase } from './start-stock-insight-run'
import type { SyncFundamentalsUseCase } from './sync-fundamentals'

class FakeJobPublisher extends DomainJobPublisher {
  public publish = vi.fn(async () => {})
  public publishBulk = vi.fn(async () => {})
}

class FakeNotifier extends DomainNotifier {
  public send = vi.fn(async () => 'sent' as const)
}

class FakeAgent extends AgentRunGateway {
  public enabled = true
  public start = vi.fn(async () => ({ runId: 'run-1' }))
  public get = vi.fn(
    async (): Promise<AgentRunState> => ({ status: 'running' })
  )
  public stop = vi.fn(async () => {})

  isEnabled() {
    return this.enabled
  }
}

const validOutput = `<result>${JSON.stringify({
  businessSummary: 'Fabricante de motores elétricos.',
  strengths: ['Margens altas'],
  risks: ['Ciclo industrial'],
  filterNotes: [],
  news: [],
  questions: []
})}</result>`

describe('stock insight use cases', () => {
  const now = new Date('2026-12-09T12:00:00Z')

  let insights: InMemoryStockInsightRepository
  let fundamentals: InMemoryStockFundamentalsRepository
  let agent: FakeAgent
  let publisher: FakeJobPublisher
  let notifier: FakeNotifier
  let request: RequestStockInsightUseCase
  let get: GetStockInsightUseCase
  let start: StartStockInsightRunUseCase
  let poll: PollStockInsightRunUseCase

  beforeEach(() => {
    insights = new InMemoryStockInsightRepository()
    fundamentals = new InMemoryStockFundamentalsRepository()
    fundamentals.items.push(makeStockFundamentals({ ticker: 'WEGE3' }))
    agent = new FakeAgent()
    publisher = new FakeJobPublisher()
    notifier = new FakeNotifier()

    const syncFundamentals = {
      ensureFresh: vi.fn(async () => {})
    } as unknown as SyncFundamentalsUseCase
    const notify = new NotifyStockInsightUseCase(insights, notifier)

    request = new RequestStockInsightUseCase(
      insights,
      agent,
      new GetStockAnalysisUseCase(fundamentals, syncFundamentals),
      publisher
    )
    get = new GetStockInsightUseCase(insights, agent)
    start = new StartStockInsightRunUseCase(
      insights,
      fundamentals,
      agent,
      publisher,
      notify
    )
    poll = new PollStockInsightRunUseCase(insights, agent, publisher, notify)
  })

  async function requested() {
    const result = await request.execute('user-1', 'wege3', {}, now)

    if (result.isLeft() || !result.value.pending) {
      throw new Error('expected a pending insight')
    }

    return result.value.pending
  }

  describe('request', () => {
    it('should create a pending insight and enqueue the start job', async () => {
      const pending = await requested()

      expect(pending).toMatchObject({ ticker: 'WEGE3', status: 'PENDING' })
      expect(publisher.publish).toHaveBeenCalledWith(
        QUEUES.STOCK_INSIGHTS,
        JOBS.STOCK_INSIGHT.START,
        { insightId: pending.id },
        expect.objectContaining({ jobId: `insight-start-${pending.id}` })
      )
    })

    it('should reuse a pending insight and a valid one unless forced', async () => {
      await requested()
      await request.execute('user-2', 'WEGE3', {}, now)
      expect(insights.items).toHaveLength(1)

      await insights.finish(insights.items[0].id, {
        status: 'DONE',
        result: {
          businessSummary: 'x',
          strengths: ['a'],
          risks: ['b'],
          filterNotes: [],
          news: [],
          questions: []
        },
        completedAt: now,
        expiresAt: new Date(now.getTime() + INSIGHT_TTL_MS)
      })

      const reused = await request.execute('user-1', 'WEGE3', {}, now)
      expect(reused.isRight() && reused.value.done?.status).toBe('DONE')
      expect(insights.items).toHaveLength(1)

      const forced = await request.execute(
        'user-1',
        'WEGE3',
        { force: true },
        now
      )
      expect(forced.isRight() && forced.value.pending).toBeTruthy()
      expect(forced.isRight() && forced.value.done).toBeTruthy()
      expect(insights.items).toHaveLength(2)
    })

    it('should enforce the daily limit per user', async () => {
      for (let i = 0; i < INSIGHT_DAILY_LIMIT_PER_USER; i++) {
        await insights.create({
          ticker: `TICK${i}`,
          requestedByUserId: 'user-1',
          fundamentalsFetchedAt: now,
          requestedAt: now
        })
      }

      const result = await request.execute('user-1', 'WEGE3', {}, now)

      expect(result.value).toBeInstanceOf(StockInsightLimitError)
    })

    it('should refuse when the agent is not configured or the ticker has no data', async () => {
      agent.enabled = false
      expect(
        (await request.execute('user-1', 'WEGE3', {}, now)).value
      ).toBeInstanceOf(StockInsightUnavailableError)

      agent.enabled = true
      expect(
        (await request.execute('user-1', 'XXXX3', {}, now)).value
      ).toBeInstanceOf(StockFundamentalsNotFoundError)
    })
  })

  describe('start', () => {
    it('should start the run with the stock data and schedule the first poll', async () => {
      const pending = await requested()

      await start.execute(pending.id, {}, now)

      expect(agent.start).toHaveBeenCalledWith(
        expect.objectContaining({
          key: `finance-assets-insight-${pending.id}`,
          input: expect.stringContaining('Analise a ação WEGE3')
        })
      )
      expect(insights.items[0].runId).toBe('run-1')
      expect(publisher.publish).toHaveBeenLastCalledWith(
        QUEUES.STOCK_INSIGHTS,
        JOBS.STOCK_INSIGHT.POLL,
        { insightId: pending.id, round: 1 },
        expect.objectContaining({ jobId: `insight-poll-${pending.id}-1` })
      )
    })

    it('should rethrow a temporary failure until the last attempt, then fail and notify', async () => {
      const pending = await requested()
      agent.start.mockRejectedValue(new AgentUnavailableError())

      await expect(
        start.execute(pending.id, { isLastAttempt: false }, now)
      ).rejects.toBeInstanceOf(AgentUnavailableError)
      expect(insights.items[0].status).toBe('PENDING')

      await start.execute(pending.id, { isLastAttempt: true }, now)

      expect(insights.items[0].status).toBe('FAILED')
      expect(notifier.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: { subscriberId: 'user-1' },
          payload: expect.objectContaining({
            ticker: 'WEGE3',
            status: 'FAILED'
          })
        })
      )
    })
  })

  describe('poll', () => {
    async function running() {
      const pending = await requested()
      await start.execute(pending.id, {}, now)
      publisher.publish.mockClear()

      return pending
    }

    it('should save a valid answer and notify once', async () => {
      const pending = await running()
      agent.get.mockResolvedValue({ status: 'completed', output: validOutput })

      await poll.execute(pending.id, 1, now)
      await poll.execute(pending.id, 2, now)

      expect(insights.items[0]).toMatchObject({
        status: 'DONE',
        result: expect.objectContaining({ risks: ['Ciclo industrial'] }),
        expiresAt: new Date(now.getTime() + INSIGHT_TTL_MS)
      })
      expect(notifier.send).toHaveBeenCalledTimes(1)
      expect(notifier.send).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            status: 'DONE',
            url: '/analysis?acao=WEGE3'
          }),
          transactionId: `stock-insight-${pending.id}`
        })
      )
    })

    it('should fail an answer out of format', async () => {
      const pending = await running()
      agent.get.mockResolvedValue({ status: 'completed', output: 'Sem JSON.' })

      await poll.execute(pending.id, 1, now)

      expect(insights.items[0]).toMatchObject({
        status: 'FAILED',
        error: 'O agente respondeu fora do formato esperado.'
      })
    })

    it('should keep polling while running and stop after the deadline', async () => {
      const pending = await running()

      await poll.execute(pending.id, 3, now)
      expect(publisher.publish).toHaveBeenCalledWith(
        QUEUES.STOCK_INSIGHTS,
        JOBS.STOCK_INSIGHT.POLL,
        { insightId: pending.id, round: 4 },
        expect.objectContaining({ jobId: `insight-poll-${pending.id}-4` })
      )

      const late = new Date(now.getTime() + INSIGHT_DEADLINE_MS)
      await poll.execute(pending.id, 60, late)

      expect(agent.stop).toHaveBeenCalledWith('run-1')
      expect(insights.items[0]).toMatchObject({
        status: 'FAILED',
        error: 'A análise passou do tempo limite.'
      })
    })

    it('should retry later when the agent is temporarily unavailable', async () => {
      const pending = await running()
      agent.get.mockRejectedValue(new AgentUnavailableError())

      await poll.execute(pending.id, 1, now)

      expect(insights.items[0].status).toBe('PENDING')
      expect(publisher.publish).toHaveBeenCalledTimes(1)
    })

    it('should fail a failed run', async () => {
      const pending = await running()
      agent.get.mockResolvedValue({ status: 'failed', error: 'boom' })

      await poll.execute(pending.id, 1, now)

      expect(insights.items[0].status).toBe('FAILED')
    })
  })

  describe('get', () => {
    it('should report a stale pending insight as failed', async () => {
      await requested()

      const later = new Date(now.getTime() + 2 * INSIGHT_DEADLINE_MS)
      const result = await get.execute('WEGE3', later)

      expect(result.value).toMatchObject({
        ticker: 'WEGE3',
        enabled: true,
        pending: null,
        done: null,
        failed: expect.objectContaining({ status: 'FAILED' })
      })
    })
  })
})
