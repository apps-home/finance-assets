import { PayloadError } from '@/core/domain/errors/payload-error'

export class StockInsightUnavailableError extends PayloadError {
  constructor() {
    super('Análise qualitativa não configurada')
  }
}
