import { TaxDeclaredPosition } from './tax-declared-position.entity'

export abstract class TaxDeclaredPositionRepository {
  abstract list(userId: string): Promise<TaxDeclaredPosition[]>
  abstract findById(
    id: string,
    userId: string
  ): Promise<TaxDeclaredPosition | null>
  abstract findByAssetAndYear(
    assetId: string,
    year: number,
    userId: string
  ): Promise<TaxDeclaredPosition | null>
  abstract save(position: TaxDeclaredPosition): Promise<void>
  abstract delete(id: string): Promise<void>
}
