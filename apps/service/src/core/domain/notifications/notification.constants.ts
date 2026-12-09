/** Identificadores dos workflows configurados no painel do Novu */
export const NOTIFICATION_WORKFLOWS = {
  PRICE_ALERT: 'price-alert',
  STOCK_INSIGHT_READY: 'stock-insight-ready'
} as const

export type NotificationWorkflow =
  (typeof NOTIFICATION_WORKFLOWS)[keyof typeof NOTIFICATION_WORKFLOWS]
