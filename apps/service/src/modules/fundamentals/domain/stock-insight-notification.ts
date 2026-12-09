import type { StockInsightRecord } from './stock-insight.repository'

/** Dados do workflow `stock-insight-ready` no Novu, usados como {{payload.<campo>}} */
export interface StockInsightNotificationPayload
  extends Record<string, unknown> {
  insightId: string
  ticker: string
  status: 'DONE' | 'FAILED'
  /** "pronta" ou "falhou" */
  statusLabel: string
  /** Página da análise na web, para o redirect da notificação */
  url: string
}

export function buildStockInsightNotification(
  insight: Pick<StockInsightRecord, 'id' | 'ticker'>,
  status: 'DONE' | 'FAILED'
): StockInsightNotificationPayload {
  return {
    insightId: insight.id,
    ticker: insight.ticker,
    status,
    statusLabel: status === 'DONE' ? 'pronta' : 'falhou',
    url: `/analysis?acao=${encodeURIComponent(insight.ticker)}`
  }
}
