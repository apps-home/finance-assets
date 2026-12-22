import type { FinanceAssets } from '@lib/finance-assets-db'
import { Inject, Injectable } from '@nestjs/common'

import { TaxDeclaredPosition } from '../../domain/tax-declared-position.entity'
import { TaxDeclaredPositionRepository } from '../../domain/tax-declared-position.repository'
import { PrismaTaxDeclaredPositionMapper } from './prisma.tax-declared-position.mapper'

@Injectable()
export class PrismaTaxDeclaredPositionRepository
  implements TaxDeclaredPositionRepository
{
  constructor(@Inject('prismaFinanceAssets') private prisma: FinanceAssets) {}

  async list(userId: string): Promise<TaxDeclaredPosition[]> {
    const rows = await this.prisma.taxDeclaredPosition.findMany({
      where: { userId }
    })

    return rows.map(PrismaTaxDeclaredPositionMapper.toDomain)
  }

  async findById(
    id: string,
    userId: string
  ): Promise<TaxDeclaredPosition | null> {
    const row = await this.prisma.taxDeclaredPosition.findFirst({
      where: { id, userId }
    })

    return row ? PrismaTaxDeclaredPositionMapper.toDomain(row) : null
  }

  async findByAssetAndYear(
    assetId: string,
    year: number,
    userId: string
  ): Promise<TaxDeclaredPosition | null> {
    const row = await this.prisma.taxDeclaredPosition.findFirst({
      where: { assetId, year, userId }
    })

    return row ? PrismaTaxDeclaredPositionMapper.toDomain(row) : null
  }

  async save(position: TaxDeclaredPosition): Promise<void> {
    const data = PrismaTaxDeclaredPositionMapper.toPrisma(position)

    await this.prisma.taxDeclaredPosition.upsert({
      where: { id: position.id },
      create: data,
      update: {
        quantity: data.quantity,
        costInBrl: data.costInBrl,
        updatedAt: data.updatedAt
      }
    })
  }

  async delete(id: string): Promise<void> {
    await this.prisma.taxDeclaredPosition.delete({ where: { id } })
  }
}
