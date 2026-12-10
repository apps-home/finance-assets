import { NotFoundError } from '@/core/domain/errors/not-found-error'

export class FiiFundamentalsNotFoundError extends NotFoundError {
  constructor() {
    super('FII fundamentals not found')
  }
}
