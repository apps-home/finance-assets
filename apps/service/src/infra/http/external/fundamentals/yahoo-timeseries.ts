/** Leitura das respostas do `ws/fundamentals-timeseries` do Yahoo */

export type YahooSeries = Array<{
  asOfDate?: string
  currencyCode?: string
  reportedValue?: { raw?: number }
} | null>

/** Cada item de `result` traz uma das séries pedidas, em qualquer ordem */
export interface YahooTimeseriesResponse {
  timeseries?: {
    result?: Array<Partial<Record<string, unknown>>> | null
  }
}

export interface YahooPoint {
  date: string
  amount: number
  currency: string | null
}

/** Pontos de uma série, um por data, do mais antigo para o mais novo */
export function readSeries(
  data: YahooTimeseriesResponse,
  name: string
): YahooPoint[] {
  const series = (data?.timeseries?.result?.find((item) => item[name])?.[
    name
  ] ?? []) as YahooSeries
  const byDate = new Map<string, YahooPoint>()

  for (const item of series) {
    const date = item?.asOfDate
    const amount = item?.reportedValue?.raw

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    if (typeof amount !== 'number') continue

    byDate.set(date, { date, amount, currency: item?.currencyCode ?? null })
  }

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}
