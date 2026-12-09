import { PayloadError } from '@/core/domain/errors/payload-error'

export class StockInsightLimitError extends PayloadError {
  constructor(limit: number) {
    super(`Limite de ${limit} análises qualitativas por dia atingido`)
  }
}
