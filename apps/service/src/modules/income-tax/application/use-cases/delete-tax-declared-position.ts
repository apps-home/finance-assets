import { Injectable } from '@nestjs/common'

import { Either, left, right } from '@/core/utils/Either'

import { TaxDeclaredPositionRepository } from '../../domain/tax-declared-position.repository'
import { TaxDeclaredPositionNotFoundError } from '../errors/tax-declared-position-not-found.error'

type DeleteTaxDeclaredPositionResponse = Either<
  TaxDeclaredPositionNotFoundError,
  void
>

@Injectable()
export class DeleteTaxDeclaredPositionUseCase {
  constructor(
    private readonly declaredPositionRepository: TaxDeclaredPositionRepository
  ) {}

  async execute(
    userId: string,
    id: string
  ): Promise<DeleteTaxDeclaredPositionResponse> {
    const position = await this.declaredPositionRepository.findById(id, userId)

    if (!position) return left(new TaxDeclaredPositionNotFoundError())

    await this.declaredPositionRepository.delete(id)

    return right(void 0)
  }
}
