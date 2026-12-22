import type { TaxDeclaredPosition as PrismaTaxDeclaredPosition } from '@lib/finance-assets-db'

import { TaxDeclaredPosition } from '../../domain/tax-declared-position.entity'

export class PrismaTaxDeclaredPositionMapper {
  static toDomain(raw: PrismaTaxDeclaredPosition): TaxDeclaredPosition {
    return TaxDeclaredPosition.create({
      id: raw.id,
      userId: raw.userId,
      assetId: raw.assetId,
      year: raw.year,
      quantity: Number(raw.quantity),
      costInBrl: Number(raw.costInBrl),
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt
    })
  }

  static toPrisma(position: TaxDeclaredPosition) {
    return {
      id: position.id,
      userId: position.userId,
      assetId: position.assetId,
      year: position.year,
      quantity: position.quantity,
      costInBrl: position.costInBrl,
      createdAt: position.createdAt,
      updatedAt: position.updatedAt
    }
  }
}
