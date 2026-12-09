import type { StockInsightResult } from './stock-insight-result'

export type StockInsightStatus = 'PENDING' | 'DONE' | 'FAILED'

export interface StockInsightRecord {
  id: string
  ticker: string
  status: StockInsightStatus
  runId: string | null
  result: StockInsightResult | null
  error: string | null
  requestedByUserId: string
  fundamentalsFetchedAt: Date
  requestedAt: Date
  completedAt: Date | null
  expiresAt: Date | null
}

export interface CreateStockInsight {
  ticker: string
  requestedByUserId: string
  fundamentalsFetchedAt: Date
  requestedAt: Date
}

export type FinishStockInsight =
  | {
      status: 'DONE'
      result: StockInsightResult
      completedAt: Date
      expiresAt: Date
    }
  | { status: 'FAILED'; error: string; completedAt: Date }

/** Análises qualitativas (cache global por ticker, sem dono) */
export abstract class StockInsightRepository {
  abstract create(data: CreateStockInsight): Promise<StockInsightRecord>
  abstract findById(id: string): Promise<StockInsightRecord | null>
  /** A mais recente do ticker, em qualquer status */
  abstract findLatestByTicker(
    ticker: string
  ): Promise<StockInsightRecord | null>
  /** A mais recente com resultado, ainda dentro da validade */
  abstract findValidDoneByTicker(
    ticker: string,
    now: Date
  ): Promise<StockInsightRecord | null>
  abstract findPendingByTicker(
    ticker: string
  ): Promise<StockInsightRecord | null>
  abstract countRequestedSince(userId: string, since: Date): Promise<number>
  abstract setRunId(id: string, runId: string): Promise<void>
  /**
   * Conclui a análise só se ela ainda estiver `PENDING`. Devolve `false` quando
   * outro processo já concluiu (assim só um avisa o usuário).
   */
  abstract finish(id: string, data: FinishStockInsight): Promise<boolean>
}
