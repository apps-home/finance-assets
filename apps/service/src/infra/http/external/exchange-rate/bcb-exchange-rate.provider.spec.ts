import type { HttpService } from '@nestjs/axios'
import { of, throwError } from 'rxjs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { BcbExchangeRateProvider } from './bcb-exchange-rate.provider'

const ptax = (...items: [date: string, rate: number][]) =>
  of({
    data: {
      value: items.map(([date, rate]) => ({
        cotacaoVenda: rate,
        dataHoraCotacao: `${date} 13:03:26.125`
      }))
    }
  })

describe('BcbExchangeRateProvider', () => {
  const get = vi.fn()
  let sut: BcbExchangeRateProvider

  beforeEach(() => {
    get.mockReset()
    sut = new BcbExchangeRateProvider({ get } as unknown as HttpService)
  })

  it('should read the PTAX and include the end of the previous year', async () => {
    get.mockReturnValue(ptax(['2024-12-31', 6.1923], ['2025-01-02', 6.2086]))

    const rates = await sut.getUsdRates(2025)

    expect(rates).toEqual([
      { date: new Date('2024-12-31'), rate: 6.1923 },
      { date: new Date('2025-01-02'), rate: 6.2086 }
    ])
    expect(get.mock.calls[0]?.[1].params).toMatchObject({
      '@from': "'12-20-2024'",
      '@to': "'12-31-2025'"
    })
  })

  it('should fetch each year only once', async () => {
    get.mockReturnValue(ptax(['2025-01-02', 6.2]))

    await sut.getUsdRates(2025)
    await sut.getUsdRates(2025)

    expect(get).toHaveBeenCalledTimes(1)
  })

  it('should use the SGS series when the PTAX service is down', async () => {
    get.mockReturnValueOnce(throwError(() => new Error('503')))
    get.mockReturnValueOnce(
      of({
        data: [
          { data: '02/01/2025', valor: '6.2086' },
          { data: 'invalid', valor: 'x' }
        ]
      })
    )

    expect(await sut.getUsdRates(2025)).toEqual([
      { date: new Date('2025-01-02'), rate: 6.2086 }
    ])
    expect(get.mock.calls[1]?.[1].params).toEqual({
      formato: 'json',
      dataInicial: '20/12/2024',
      dataFinal: '31/12/2025'
    })
  })

  it('should return null when both fail and try again on the next call', async () => {
    get.mockReturnValueOnce(throwError(() => new Error('timeout')))
    get.mockReturnValueOnce(of({ data: { erro: { statusCode: 404 } } }))
    get.mockReturnValueOnce(ptax(['2025-01-02', 6.2]))

    expect(await sut.getUsdRates(2025)).toBeNull()
    expect(await sut.getUsdRates(2025)).toHaveLength(1)
  })
})
