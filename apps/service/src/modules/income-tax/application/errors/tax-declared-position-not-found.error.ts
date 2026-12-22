import { NotFoundError } from '@/core/domain/errors/not-found-error'

export class TaxDeclaredPositionNotFoundError extends NotFoundError {
  constructor(message?: string) {
    super(message || 'Declared position not found')
    this.name = TaxDeclaredPositionNotFoundError.name
  }
}
