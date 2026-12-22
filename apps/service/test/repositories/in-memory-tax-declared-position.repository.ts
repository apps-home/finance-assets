import type { TaxDeclaredPosition } from '@/modules/income-tax/domain/tax-declared-position.entity'
import type { TaxDeclaredPositionRepository } from '@/modules/income-tax/domain/tax-declared-position.repository'

export class InMemoryTaxDeclaredPositionRepository
  implements TaxDeclaredPositionRepository
{
  public items: TaxDeclaredPosition[] = []

  async list(userId: string): Promise<TaxDeclaredPosition[]> {
    return this.items.filter((item) => item.userId === userId)
  }

  async findById(
    id: string,
    userId: string
  ): Promise<TaxDeclaredPosition | null> {
    return (
      this.items.find((item) => item.id === id && item.userId === userId) ??
      null
    )
  }

  async findByAssetAndYear(
    assetId: string,
    year: number,
    userId: string
  ): Promise<TaxDeclaredPosition | null> {
    return (
      this.items.find(
        (item) =>
          item.assetId === assetId &&
          item.year === year &&
          item.userId === userId
      ) ?? null
    )
  }

  async save(position: TaxDeclaredPosition): Promise<void> {
    const index = this.items.findIndex((item) => item.id === position.id)

    if (index >= 0) {
      this.items[index] = position
    } else {
      this.items.push(position)
    }
  }

  async delete(id: string): Promise<void> {
    this.items = this.items.filter((item) => item.id !== id)
  }
}
