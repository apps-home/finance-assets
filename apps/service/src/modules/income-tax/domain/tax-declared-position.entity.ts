import { PayloadError } from '@/core/domain/errors/payload-error'
import { Optional } from '@/core/utils/Optional'

export interface TaxDeclaredPositionProps {
  id: string
  userId: string
  assetId: string
  /** Ano-calendário: a posição é a de 31/12 deste ano */
  year: number
  quantity: number
  /** Custo de aquisição em reais (nunca o valor de mercado) */
  costInBrl: number
  createdAt: Date
  updatedAt: Date
}

type EditableProps = Pick<TaxDeclaredPositionProps, 'quantity' | 'costInBrl'>

function normalize({ quantity, costInBrl }: EditableProps): EditableProps {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new PayloadError('Declared quantity cannot be negative')
  }

  if (!Number.isFinite(costInBrl) || costInBrl < 0) {
    throw new PayloadError('Declared cost cannot be negative')
  }

  if (quantity === 0 && costInBrl > 0) {
    throw new PayloadError('An empty position cannot have a declared cost')
  }

  return { quantity, costInBrl: Math.round(costInBrl * 100) / 100 }
}

/** Situação de um ativo em 31/12 como consta na declaração entregue */
export class TaxDeclaredPosition implements TaxDeclaredPositionProps {
  private _props: TaxDeclaredPositionProps

  constructor(props: TaxDeclaredPositionProps) {
    this._props = props
  }

  static create(
    props: Optional<TaxDeclaredPositionProps, 'id' | 'createdAt' | 'updatedAt'>
  ): TaxDeclaredPosition {
    return new TaxDeclaredPosition({
      ...normalize(props),
      id: props.id || crypto.randomUUID(),
      userId: props.userId,
      assetId: props.assetId,
      year: props.year,
      createdAt: props.createdAt || new Date(),
      updatedAt: props.updatedAt || new Date()
    })
  }

  update(props: EditableProps) {
    this._props = {
      ...this._props,
      ...normalize(props),
      updatedAt: new Date()
    }
  }

  get id(): string {
    return this._props.id
  }

  get userId(): string {
    return this._props.userId
  }

  get assetId(): string {
    return this._props.assetId
  }

  get year(): number {
    return this._props.year
  }

  get quantity(): number {
    return this._props.quantity
  }

  get costInBrl(): number {
    return this._props.costInBrl
  }

  get createdAt(): Date {
    return this._props.createdAt
  }

  get updatedAt(): Date {
    return this._props.updatedAt
  }
}
