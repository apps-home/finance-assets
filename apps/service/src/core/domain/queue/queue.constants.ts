export const QUEUES = {
  ASSET_PROCESSING: 'asset-processing',
  DIVIDEND_PROCESSING: 'dividend-processing',
  STOCK_INSIGHTS: 'stock-insights'
} as const

export const JOBS = {
  ASSET: {
    UPDATE_PRICE: 'update-price'
  },
  DIVIDEND: {
    SYNC: 'sync-dividends'
  },
  STOCK_INSIGHT: {
    START: 'insight-start',
    POLL: 'insight-poll'
  }
} as const
