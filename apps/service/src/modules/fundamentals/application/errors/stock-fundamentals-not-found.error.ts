import { NotFoundError } from '@/core/domain/errors/not-found-error'

export class StockFundamentalsNotFoundError extends NotFoundError {
  constructor() {
    super('Stock fundamentals not found')
  }
}
