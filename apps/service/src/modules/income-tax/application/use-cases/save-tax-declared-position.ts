import { Injectable } from '@nestjs/common'

import { PayloadError } from '@/core/domain/errors/payload-error'
import { Either, left, right } from '@/core/utils/Either'
import { AssetNotFoundError } from '@/modules/assets/asset/application/errors/asset-not-found.error'
import { AssetRepository } from '@/modules/assets/asset/domain/asset.repository'
import { CategoryNotFoundError } from '@/modules/assets/categories/application/errors/category-not-found.error'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import { CategoryRepository } from '@/modules/assets/categories/domain/category.repository'

import { TaxDeclaredPosition } from '../../domain/tax-declared-position.entity'
import { TaxDeclaredPositionRepository } from '../../domain/tax-declared-position.repository'

export interface SaveTaxDeclaredPositionPayload {
  assetId: string
  year: number
  quantity: number
  costInBrl: number
}

type SaveTaxDeclaredPositionResponse = Either<
  AssetNotFoundError | CategoryNotFoundError | PayloadError,
  void
>

/** Cria ou corrige o que foi declarado de um ativo em 31/12 de um ano */
@Injectable()
export class SaveTaxDeclaredPositionUseCase {
  constructor(
    private readonly declaredPositionRepository: TaxDeclaredPositionRepository,
    private readonly assetRepository: AssetRepository,
    private readonly categoryRepository: CategoryRepository
  ) {}

  async execute(
    userId: string,
    data: SaveTaxDeclaredPositionPayload
  ): Promise<SaveTaxDeclaredPositionResponse> {
    if (data.year >= new Date().getUTCFullYear()) {
      return left(new PayloadError('Only closed years can be declared'))
    }

    const asset = await this.assetRepository.findById(data.assetId, userId)

    if (!asset) return left(new AssetNotFoundError())

    const category = await this.categoryRepository.findById(
      asset.categoryId,
      userId
    )

    if (!category) return left(new CategoryNotFoundError())

    if (category.type === CategoryType.FIXED) {
      return left(
        new PayloadError('Fixed income is declared from the bank statement')
      )
    }

    try {
      const existing = await this.declaredPositionRepository.findByAssetAndYear(
        asset.id,
        data.year,
        userId
      )

      existing?.update(data)

      await this.declaredPositionRepository.save(
        existing ?? TaxDeclaredPosition.create({ ...data, userId })
      )

      return right(void 0)
    } catch (error) {
      if (error instanceof PayloadError) return left(error)

      throw error
    }
  }
}
