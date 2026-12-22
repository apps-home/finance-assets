import { HttpService } from '@nestjs/axios'
import { Injectable, Logger } from '@nestjs/common'
import { firstValueFrom } from 'rxjs'

import {
  type ExchangeRate,
  ExchangeRateGateway
} from '@/core/http/external/exchange-rate/exchange-rate.gateway'

interface PtaxResponse {
  value?: {
    cotacaoVenda: number
    /** yyyy-MM-dd HH:mm:ss */
    dataHoraCotacao: string
  }[]
}

interface BcbSeriesItem {
  /** dd/MM/yyyy */
  data: string
  valor: string
}

const PTAX_URL =
  'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@from,dataFinalCotacao=@to)'

/** Série 1 do SGS: dólar comercial de venda, igual à PTAX de fechamento */
const USD_SELL_SERIES = 1

/** O ano corrente ganha uma cotação por dia útil */
const CURRENT_YEAR_TTL_MS = 3 * 60 * 60 * 1000

/**
 * PTAX de venda do Banco Central, gratuita e sem chave. O SGS, outro serviço do
 * BC com a mesma cotação, cobre as quedas do serviço da PTAX. Ano encerrado não
 * muda e fica em memória; falha não é guardada, para tentar de novo.
 */
@Injectable()
export class BcbExchangeRateProvider implements ExchangeRateGateway {
  private readonly logger = new Logger(BcbExchangeRateProvider.name)
  private readonly cache = new Map<
    number,
    { rates: ExchangeRate[]; expiresAt: number }
  >()

  constructor(private readonly httpService: HttpService) {}

  async getUsdRates(year: number): Promise<ExchangeRate[] | null> {
    const cached = this.cache.get(year)

    if (cached && cached.expiresAt > Date.now()) return cached.rates

    // Começa em 20/12 para o 1º de janeiro achar a cotação anterior
    const rates =
      (await this.tryFetch('PTAX', year, () => this.fetchPtax(year))) ??
      (await this.tryFetch('SGS', year, () => this.fetchSgs(year)))

    if (rates) {
      const isClosed = year < new Date().getUTCFullYear()

      this.cache.set(year, {
        rates,
        expiresAt: isClosed ? Infinity : Date.now() + CURRENT_YEAR_TTL_MS
      })
    }

    return rates
  }

  /** Sem cotações ou com erro devolve null, para passar à próxima fonte */
  private async tryFetch(
    source: string,
    year: number,
    fetch: () => Promise<ExchangeRate[]>
  ): Promise<ExchangeRate[] | null> {
    try {
      const rates = (await fetch()).filter(
        ({ date, rate }) => !Number.isNaN(date.getTime()) && rate > 0
      )

      if (rates.length > 0) return rates

      this.logger.warn(`No USD rates for ${year} from BCB ${source}`)
    } catch (error) {
      this.logger.error(
        `Failed to fetch USD rates of ${year} from BCB ${source}`,
        error instanceof Error ? error.message : error
      )
    }

    return null
  }

  private async fetchPtax(year: number): Promise<ExchangeRate[]> {
    const { data } = await firstValueFrom(
      this.httpService.get<PtaxResponse>(PTAX_URL, {
        params: {
          '@from': `'12-20-${year - 1}'`,
          '@to': `'12-31-${year}'`,
          $format: 'json',
          $select: 'cotacaoVenda,dataHoraCotacao'
        }
      })
    )

    return (data.value ?? []).map((item) => ({
      date: new Date(item.dataHoraCotacao.slice(0, 10)),
      rate: item.cotacaoVenda
    }))
  }

  private async fetchSgs(year: number): Promise<ExchangeRate[]> {
    const { data } = await firstValueFrom(
      this.httpService.get<BcbSeriesItem[] | unknown>(
        `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${USD_SELL_SERIES}/dados`,
        {
          params: {
            formato: 'json',
            dataInicial: `20/12/${year - 1}`,
            dataFinal: `31/12/${year}`
          }
        }
      )
    )

    // Período sem dados vem como objeto de erro
    if (!Array.isArray(data)) return []

    return (data as BcbSeriesItem[]).map((item) => ({
      date: new Date(item.data.split('/').reverse().join('-')),
      rate: Number(item.valor)
    }))
  }
}
