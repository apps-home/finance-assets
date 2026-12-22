import { makeAsset } from '@test/factories/make-asset'
import { makeCategory } from '@test/factories/make-category'
import { InMemoryAssetRepository } from '@test/repositories/in-memory-asset.repository'
import { InMemoryCategoryRepository } from '@test/repositories/in-memory-category.repository'
import { InMemoryTaxDeclaredPositionRepository } from '@test/repositories/in-memory-tax-declared-position.repository'
import { beforeEach, describe, expect, it } from 'vitest'

import { NotFoundError } from '@/core/domain/errors/not-found-error'
import { PayloadError } from '@/core/domain/errors/payload-error'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'

import { DeleteTaxDeclaredPositionUseCase } from './delete-tax-declared-position'
import { SaveTaxDeclaredPositionUseCase } from './save-tax-declared-position'

describe('Declared position use cases', () => {
  let repository: InMemoryTaxDeclaredPositionRepository
  let save: SaveTaxDeclaredPositionUseCase
  let remove: DeleteTaxDeclaredPositionUseCase

  const data = { assetId: 'petr', year: 2025, quantity: 10, costInBrl: 100 }

  beforeEach(() => {
    const categoryRepository = new InMemoryCategoryRepository()
    const assetRepository = new InMemoryAssetRepository(categoryRepository)
    repository = new InMemoryTaxDeclaredPositionRepository()
    save = new SaveTaxDeclaredPositionUseCase(
      repository,
      assetRepository,
      categoryRepository
    )
    remove = new DeleteTaxDeclaredPositionUseCase(repository)

    categoryRepository.items.push(
      makeCategory({
        id: 'br',
        userId: 'user-1',
        type: CategoryType.VARIABLE_BR
      }),
      makeCategory({ id: 'fixed', userId: 'user-1', type: CategoryType.FIXED })
    )
    assetRepository.items.push(
      makeAsset({ id: 'petr', categoryId: 'br' }),
      makeAsset({ id: 'cdb', categoryId: 'fixed' })
    )
  })

  it('should keep a single value per asset and year', async () => {
    await save.execute('user-1', data)
    await save.execute('user-1', { ...data, quantity: 12, costInBrl: 130 })
    await save.execute('user-1', { ...data, year: 2024 })

    expect(
      repository.items.map(({ year, quantity, costInBrl }) => ({
        year,
        quantity,
        costInBrl
      }))
    ).toEqual([
      { year: 2025, quantity: 12, costInBrl: 130 },
      { year: 2024, quantity: 10, costInBrl: 100 }
    ])
  })

  it('should not accept an asset of another user', async () => {
    const result = await save.execute('user-2', data)

    expect(result.value).toBeInstanceOf(NotFoundError)
    expect(repository.items).toHaveLength(0)
  })

  it.each([
    ['fixed income', { assetId: 'cdb' }],
    ['a year that is not over', { year: new Date().getUTCFullYear() }],
    ['cost without quantity', { quantity: 0 }],
    ['negative cost', { costInBrl: -1 }]
  ])('should reject %s', async (_, override) => {
    const result = await save.execute('user-1', { ...data, ...override })

    expect(result.value).toBeInstanceOf(PayloadError)
    expect(repository.items).toHaveLength(0)
  })

  it('should delete only a value of the user', async () => {
    await save.execute('user-1', data)
    const id = repository.items[0]?.id ?? ''

    expect((await remove.execute('user-2', id)).value).toBeInstanceOf(
      NotFoundError
    )
    expect(repository.items).toHaveLength(1)

    expect((await remove.execute('user-1', id)).isRight()).toBe(true)
    expect(repository.items).toHaveLength(0)
  })
})
