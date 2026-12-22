import type { ExchangeRate } from '@/core/http/external/exchange-rate/exchange-rate.gateway'
import { DAY_MS } from '@/core/utils/utc-date'

/** Maior sequência sem cotação esperada (fim de semana com feriados) */
const MAX_GAP_DAYS = 10

/** Cotação do dia ou do último dia útil anterior; null quando não há */
export type ExchangeRateLookup = (date: Date) => number | null

export function createExchangeRateLookup(
  rates: ExchangeRate[]
): ExchangeRateLookup {
  const rateByDay = new Map(
    rates.map(({ date, rate }) => [date.getTime(), rate])
  )

  return (date) => {
    for (let gap = 0; gap <= MAX_GAP_DAYS; gap++) {
      const rate = rateByDay.get(date.getTime() - gap * DAY_MS)

      if (rate !== undefined) return rate
    }

    return null
  }
}
