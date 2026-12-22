import { describe, expect, it } from 'vitest'

import {
  Transaction,
  type TransactionProps,
  TransactionType
} from '@/modules/transactions/domain/transaction.entity'

import { createExchangeRateLookup } from './exchange-rate-lookup'
import { TaxDeclaredPosition } from './tax-declared-position.entity'
import {
  buildTaxPosition,
  type TaxPositionInput,
  TaxWarning
} from './tax-position'

function operation(
  type: TransactionType,
  date: string,
  props: Partial<TransactionProps> = {}
) {
  return Transaction.create({
    assetId: 'asset-1',
    userId: 'user-1',
    ...props,
    type,
    date: new Date(date)
  })
}

function declared(year: number, quantity: number, costInBrl: number) {
  return TaxDeclaredPosition.create({
    userId: 'user-1',
    assetId: 'asset-1',
    year,
    quantity,
    costInBrl
  })
}

function input(override: Partial<TaxPositionInput> = {}): TaxPositionInput {
  return {
    asset: { quantity: null, averagePrice: null },
    currency: 'BRL',
    transactions: [],
    declared: [],
    usdRate: () => null,
    ...override
  }
}

const { OPENING, BUY, SELL, SPLIT, REVERSE_SPLIT, BONUS } = TransactionType

describe('buildTaxPosition', () => {
  it('should use the weighted average cost, with buy fees and without sale result', () => {
    const transactions = [
      operation(BUY, '2025-03-10', { quantity: 100, price: 10, fees: 5 }),
      operation(BUY, '2026-02-10', { quantity: 100, price: 20, fees: 5 }),
      operation(SELL, '2026-05-10', { quantity: 50, price: 90, fees: 9 })
    ]

    expect(buildTaxPosition(input({ transactions }), 2025)).toEqual({
      position: { quantity: 100, costInBrl: 1005 },
      warnings: []
    })
    // 3010 / 200 × 150
    expect(buildTaxPosition(input({ transactions }), 2026)).toEqual({
      position: { quantity: 150, costInBrl: 2257.5 },
      warnings: []
    })
  })

  it('should include operations of December 31st and ignore the next day', () => {
    const transactions = [
      operation(BUY, '2025-12-31', { quantity: 1, price: 10 }),
      operation(BUY, '2026-01-01', { quantity: 1, price: 30 })
    ]

    expect(buildTaxPosition(input({ transactions }), 2025).position).toEqual({
      quantity: 1,
      costInBrl: 10
    })
  })

  it('should keep the cost on splits and add the attributed cost of a bonus', () => {
    const transactions = [
      operation(BUY, '2026-01-10', { quantity: 10, price: 100 }),
      operation(SPLIT, '2026-02-10', { factor: 4 }),
      operation(REVERSE_SPLIT, '2026-03-10', { factor: 2 }),
      operation(BONUS, '2026-04-10', { quantity: 2, price: 15 })
    ]

    expect(buildTaxPosition(input({ transactions }), 2026).position).toEqual({
      quantity: 22,
      costInBrl: 1030
    })
  })

  it('should restart the cost after the position is closed', () => {
    const transactions = [
      operation(BUY, '2026-01-10', { quantity: 3, price: 33.33 }),
      operation(SELL, '2026-02-10', { quantity: 3, price: 1 }),
      operation(BUY, '2026-03-10', { quantity: 1, price: 7 })
    ]

    expect(buildTaxPosition(input({ transactions }), 2026).position).toEqual({
      quantity: 1,
      costInBrl: 7
    })
  })

  it('should assume the opening position existed before it was registered', () => {
    const transactions = [
      operation(OPENING, '2026-06-09', { quantity: 10, price: 5 }),
      operation(BUY, '2026-06-10', { quantity: 10, price: 7 })
    ]

    expect(buildTaxPosition(input({ transactions }), 2025)).toEqual({
      position: { quantity: 10, costInBrl: 50 },
      warnings: [TaxWarning.ESTIMATED_OPENING]
    })
    expect(buildTaxPosition(input({ transactions }), 2026)).toEqual({
      position: { quantity: 20, costInBrl: 120 },
      warnings: []
    })
  })

  it('should start from the latest declared value and replay only later operations', () => {
    const base = input({
      transactions: [
        operation(OPENING, '2026-06-09', { quantity: 10, price: 5 }),
        operation(BUY, '2026-06-10', { quantity: 10, price: 7 })
      ],
      declared: [declared(2024, 1, 1), declared(2025, 10, 48.5)]
    })

    expect(buildTaxPosition(base, 2025)).toEqual({
      position: { quantity: 10, costInBrl: 48.5 },
      warnings: []
    })
    expect(buildTaxPosition(base, 2026)).toEqual({
      position: { quantity: 20, costInBrl: 118.5 },
      warnings: []
    })
  })

  it('should ignore values declared for later years', () => {
    const base = input({
      transactions: [operation(BUY, '2024-05-10', { quantity: 1, price: 9 })],
      declared: [declared(2025, 5, 500)]
    })

    expect(buildTaxPosition(base, 2024).position).toEqual({
      quantity: 1,
      costInBrl: 9
    })
  })

  it('should fall back to the registered position without operations', () => {
    expect(
      buildTaxPosition(
        input({ asset: { quantity: 4, averagePrice: 25 } }),
        2026
      )
    ).toEqual({
      position: { quantity: 4, costInBrl: 100 },
      warnings: [TaxWarning.NO_TRANSACTIONS]
    })
    expect(
      buildTaxPosition(
        input({ asset: { quantity: 4, averagePrice: null } }),
        2026
      )
    ).toEqual({
      position: { quantity: 4, costInBrl: null },
      warnings: [TaxWarning.NO_TRANSACTIONS, TaxWarning.MISSING_COST]
    })
  })

  it('should flag a sale larger than the position instead of failing', () => {
    const transactions = [
      operation(BUY, '2026-01-10', { quantity: 1, price: 10 }),
      operation(SELL, '2026-02-10', { quantity: 5, price: 10 })
    ]

    expect(buildTaxPosition(input({ transactions }), 2026)).toEqual({
      position: { quantity: 0, costInBrl: 0 },
      warnings: [TaxWarning.INCONSISTENT_SALE]
    })
  })

  describe('in dollars', () => {
    const usdRate = createExchangeRateLookup([
      { date: new Date('2026-01-09'), rate: 5 },
      { date: new Date('2026-02-10'), rate: 6 }
    ])

    it('should convert each buy by the official rate, not the typed one', () => {
      const transactions = [
        // Sábado: vale a cotação de sexta
        operation(BUY, '2026-01-10', {
          quantity: 2,
          price: 100,
          exchangeRate: 5.5
        }),
        operation(BUY, '2026-02-10', {
          quantity: 2,
          price: 100,
          fees: 1,
          exchangeRate: 6.5
        }),
        operation(SELL, '2026-02-10', {
          quantity: 1,
          price: 500,
          exchangeRate: 6.5
        })
      ]

      // (1000 + 1206) × 3/4
      expect(
        buildTaxPosition(
          input({ transactions, currency: 'USD', usdRate }),
          2026
        )
      ).toEqual({
        position: { quantity: 3, costInBrl: 1654.5 },
        warnings: []
      })
    })

    it('should use the typed rate, with a warning, when there is no official one', () => {
      const transactions = [
        operation(BUY, '2026-05-10', {
          quantity: 1,
          price: 100,
          exchangeRate: 5.5
        })
      ]

      expect(
        buildTaxPosition(
          input({ transactions, currency: 'USD', usdRate }),
          2026
        )
      ).toEqual({
        position: { quantity: 1, costInBrl: 550 },
        warnings: [TaxWarning.RATE_FALLBACK]
      })
      // A PTAX é do dólar: outra moeda não pode usá-la
      expect(
        buildTaxPosition(
          input({
            transactions: [
              operation(BUY, '2026-02-10', {
                quantity: 1,
                price: 100,
                exchangeRate: 7
              })
            ],
            currency: 'EUR',
            usdRate
          }),
          2026
        ).position.costInBrl
      ).toBe(700)
    })

    it('should not invent the cost of an opening position without a rate', () => {
      const transactions = [
        operation(OPENING, '2026-02-09', { quantity: 1, price: 100 }),
        operation(BUY, '2026-02-10', {
          quantity: 1,
          price: 100,
          exchangeRate: 5
        })
      ]
      const base = input({ transactions, currency: 'USD', usdRate })

      expect(buildTaxPosition(base, 2026)).toEqual({
        position: { quantity: 2, costInBrl: null },
        warnings: [TaxWarning.MISSING_OPENING_RATE]
      })
      expect(
        buildTaxPosition({ ...base, declared: [declared(2025, 1, 450)] }, 2026)
      ).toEqual({ position: { quantity: 2, costInBrl: 1050 }, warnings: [] })
    })
  })
})
