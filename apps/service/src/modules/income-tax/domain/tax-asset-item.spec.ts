import { makeAsset } from '@test/factories/make-asset'
import { describe, expect, it } from 'vitest'

import type { AssetProps } from '@/modules/assets/asset/domain/asset.entity'
import { CategoryType } from '@/modules/assets/categories/domain/category.entity'
import {
  Transaction,
  type TransactionProps,
  TransactionType
} from '@/modules/transactions/domain/transaction.entity'

import {
  buildTaxAssetItem,
  type TaxAssetInput,
  TaxAssetStatus
} from './tax-asset-item'
import { TaxDeclaredPosition } from './tax-declared-position.entity'
import { TaxWarning } from './tax-position'

const { BUY, SELL } = TransactionType

function trade(
  type: TransactionType,
  date: string,
  quantity: number,
  price: number,
  props: Partial<TransactionProps> = {}
) {
  return Transaction.create({
    assetId: 'asset-1',
    userId: 'user-1',
    quantity,
    price,
    ...props,
    type,
    date: new Date(date)
  })
}

function build(
  transactions: Transaction[],
  {
    asset,
    type = CategoryType.VARIABLE_BR,
    currency = 'BRL',
    ...override
  }: Partial<Omit<TaxAssetInput, 'asset'>> & {
    asset?: Partial<AssetProps>
    type?: CategoryType
    currency?: string
  } = {}
) {
  return buildTaxAssetItem({
    asset: makeAsset({
      categoryId: 'category-1',
      name: 'Petrobras',
      ticker: 'PETR4',
      ...asset
    }),
    category: { id: 'category-1', name: 'Ações', type, currency },
    transactions,
    declared: [],
    usdRate: () => 5,
    year: 2026,
    ...override
  })
}

describe('buildTaxAssetItem', () => {
  it.each([
    ['a new asset', [trade(BUY, '2026-02-10', 1, 10)], TaxAssetStatus.INCLUDE],
    [
      'a changed asset',
      [trade(BUY, '2025-02-10', 1, 10), trade(BUY, '2026-02-10', 1, 10)],
      TaxAssetStatus.UPDATE
    ],
    [
      'an untouched asset',
      [trade(BUY, '2025-02-10', 1, 10)],
      TaxAssetStatus.UNCHANGED
    ],
    [
      'a closed asset',
      [trade(BUY, '2025-02-10', 1, 10), trade(SELL, '2026-02-10', 1, 10)],
      TaxAssetStatus.CLOSE
    ],
    [
      'an asset bought and sold in the year',
      [trade(BUY, '2026-02-10', 1, 10), trade(SELL, '2026-03-10', 1, 10)],
      TaxAssetStatus.BOUGHT_AND_SOLD
    ]
  ])('should classify %s', (_, transactions, status) => {
    expect(build(transactions)?.status).toBe(status)
  })

  it('should tell a change of cost even when the quantity is the same', () => {
    const item = build([
      trade(BUY, '2025-02-10', 1, 10),
      trade(SELL, '2026-02-10', 1, 10),
      trade(BUY, '2026-03-10', 1, 30)
    ])

    expect(item).toMatchObject({
      status: TaxAssetStatus.UPDATE,
      previous: { quantity: 1, costInBrl: 10 },
      current: { quantity: 1, costInBrl: 30 }
    })
  })

  it('should leave out assets with no position nor operations in the year', () => {
    expect(
      build([trade(BUY, '2024-02-10', 1, 10), trade(SELL, '2024-03-10', 1, 10)])
    ).toBeNull()
    expect(build([trade(BUY, '2027-02-10', 1, 10)])).toBeNull()
  })

  it('should warn when the declared value does not lead to the current quantity', () => {
    const declared = [
      TaxDeclaredPosition.create({
        id: 'declared-1',
        userId: 'user-1',
        assetId: 'asset-1',
        year: 2025,
        quantity: 5,
        costInBrl: 50
      })
    ]
    const transactions = [trade(BUY, '2026-02-10', 1, 10)]

    expect(
      build(transactions, { declared, asset: { quantity: 8 } })
    ).toMatchObject({
      declaredPreviousId: 'declared-1',
      warnings: [TaxWarning.QUANTITY_MISMATCH]
    })
    expect(
      build(transactions, { declared, asset: { quantity: 6 } })?.warnings
    ).toEqual([])
  })

  it('should suggest the code only when the ticker is not ambiguous', () => {
    const buys = [trade(BUY, '2026-02-10', 1, 10)]
    const suggestion = (type: CategoryType, ticker: string) => {
      const item = build(buys, { type, asset: { ticker } })
      return [item?.suggestedGroup, item?.suggestedCode]
    }

    expect(suggestion(CategoryType.VARIABLE_BR, 'PETR4')).toEqual(['03', '01'])
    expect(suggestion(CategoryType.VARIABLE_BR, 'BOVA11')).toEqual([null, null])
    expect(suggestion(CategoryType.VARIABLE_BR, 'AAPL34')).toEqual([null, null])
    expect(suggestion(CategoryType.FII, 'MXRF11')).toEqual(['07', '03'])
    expect(suggestion(CategoryType.CRYPTO, 'BTC')).toEqual(['08', null])
  })

  it('should describe a Brazilian asset by quantity and average cost', () => {
    const item = build([trade(BUY, '2026-02-10', 100, 38.5)], {
      asset: { broker: 'XP' }
    })

    expect(item?.description).toBe(
      '100 ações de PETR4 - Petrobras. Custo médio de R$ 38,50. Corretora: XP.'
    )
  })

  it('should not repeat the period of a name that already ends with one', () => {
    const item = build([trade(BUY, '2026-02-10', 1, 10)], {
      asset: { ticker: 'AAPL', name: 'Apple Inc.' }
    })

    expect(item?.description).toContain('AAPL - Apple Inc. Custo')
  })

  it('should describe each operation of the year for an asset abroad', () => {
    const item = build(
      [
        trade(BUY, '2025-02-10', 1, 100, { exchangeRate: 4 }),
        trade(BUY, '2026-02-10', 1.5, 100, { fees: 1, exchangeRate: 4 }),
        trade(SELL, '2026-03-10', 0.5, 200, { exchangeRate: 4 })
      ],
      {
        type: CategoryType.VARIABLE_US,
        currency: 'USD',
        asset: { ticker: 'VOO', name: 'Vanguard' }
      }
    )

    expect(item?.current).toEqual({ quantity: 2, costInBrl: 1004 })
    expect(item?.description).toBe(
      '2 ações de VOO - Vanguard. Custo médio de R$ 502,00. Em 2026: ' +
        'compra em 10/02/2026 de 1,5 por US$ 151,00 (câmbio 5,0000 = R$ 755,00); ' +
        'venda em 10/03/2026 de 0,5 por US$ 100,00 (câmbio 5,0000 = R$ 500,00).'
    )
  })
})
