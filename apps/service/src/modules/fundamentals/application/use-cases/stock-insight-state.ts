import type {
  StockInsightRecord,
  StockInsightRepository
} from '../../domain/stock-insight.repository'
import {
  INSIGHT_DEADLINE_MS,
  INSIGHT_STALE_GRACE_MS
} from '../../domain/stock-insight-policy'
import type { StockInsightResult } from '../../domain/stock-insight-result'

export interface StockInsightView {
  id: string
  ticker: string
  status: StockInsightRecord['status']
  result: StockInsightResult | null
  error: string | null
  requestedAt: Date
  completedAt: Date | null
  expiresAt: Date | null
}

/**
 * Situação da análise qualitativa de um ticker:
 * - `done`: a análise válida mais recente (mostrada mesmo durante um "Refazer")
 * - `pending`: a que está rodando
 * - `failed`: a última tentativa, quando falhou depois da análise válida
 */
export interface StockInsightState {
  ticker: string
  done: StockInsightView | null
  pending: StockInsightView | null
  failed: StockInsightView | null
}

export function toStockInsightView(
  record: StockInsightRecord
): StockInsightView {
  return {
    id: record.id,
    ticker: record.ticker,
    status: record.status,
    result: record.result,
    error: record.error,
    requestedAt: record.requestedAt,
    completedAt: record.completedAt,
    expiresAt: record.expiresAt
  }
}

/** Pendente muito além do prazo: o job se perdeu (ex.: Redis limpo) */
export function isStale(record: StockInsightRecord, now: Date): boolean {
  return (
    record.status === 'PENDING' &&
    now.getTime() - record.requestedAt.getTime() >
      INSIGHT_DEADLINE_MS + INSIGHT_STALE_GRACE_MS
  )
}

export async function loadStockInsightState(
  repository: StockInsightRepository,
  ticker: string,
  now: Date
): Promise<StockInsightState> {
  let pending = await repository.findPendingByTicker(ticker)

  if (pending && isStale(pending, now)) {
    await repository.finish(pending.id, {
      status: 'FAILED',
      error: 'A análise foi interrompida. Tente de novo.',
      completedAt: now
    })
    pending = null
  }

  const [done, latest] = await Promise.all([
    repository.findValidDoneByTicker(ticker, now),
    repository.findLatestByTicker(ticker)
  ])

  const failed =
    latest?.status === 'FAILED' &&
    (!done || latest.requestedAt > done.requestedAt)
      ? latest
      : null

  return {
    ticker,
    done: done ? toStockInsightView(done) : null,
    pending: pending ? toStockInsightView(pending) : null,
    failed: failed ? toStockInsightView(failed) : null
  }
}
