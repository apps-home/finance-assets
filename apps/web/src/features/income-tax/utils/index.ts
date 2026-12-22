import type {
  TaxAssetItem,
  TaxAssetStatus,
  TaxIncomeKind,
  TaxIncomeRow,
  TaxIncomeSection,
  TaxWarning
} from '../api/types'

const YEARS_LISTED = 5
/** Junho (0-11): a entrega da declaração vai até o fim de maio */
const NEXT_DECLARATION_MONTH = 5

/** Anos-base disponíveis, do mais recente para o mais antigo */
export function getTaxYears(now = new Date()): number[] {
  return Array.from(
    { length: YEARS_LISTED },
    (_, index) => now.getFullYear() - index
  )
}

/**
 * Até maio, o interesse é a declaração em entrega (ano passado); depois, a que
 * está se formando.
 */
export function getDefaultTaxYear(now = new Date()): number {
  return now.getMonth() < NEXT_DECLARATION_MONTH
    ? now.getFullYear() - 1
    : now.getFullYear()
}

export const TAX_STATUS_LABELS: Record<TaxAssetStatus, string> = {
  INCLUDE: 'Incluir item',
  UPDATE: 'Atualizar',
  UNCHANGED: 'Sem mudança',
  CLOSE: 'Zerar',
  BOUGHT_AND_SOLD: 'Comprado e vendido no ano'
}

export const TAX_STATUS_COLORS: Record<TaxAssetStatus, string> = {
  INCLUDE: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  UPDATE: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  UNCHANGED: 'bg-muted text-muted-foreground',
  CLOSE: 'bg-red-500/10 text-red-700 dark:text-red-400',
  BOUGHT_AND_SOLD: 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
}

export function getWarningMessage(warning: TaxWarning, year: number): string {
  const messages: Record<TaxWarning, string> = {
    ESTIMATED_OPENING: `O saldo inicial foi cadastrado com data posterior a 31/12/${year - 1}. Confira o valor anterior com a sua última declaração.`,
    NO_TRANSACTIONS:
      'Este ativo não tem operações registradas. Os valores são os do cadastro de hoje, iguais nos dois anos.',
    MISSING_COST:
      'Falta o preço médio no cadastro, então não há custo para declarar.',
    MISSING_OPENING_RATE:
      'Falta o câmbio da compra inicial. Informe o valor em reais que você declarou no ano anterior.',
    RATE_FALLBACK:
      'Não achei a PTAX (cotação oficial do Banco Central) de alguma data e usei o câmbio que você registrou.',
    RATE_MISSING:
      'Há operação sem câmbio, então o custo em reais não pôde ser calculado.',
    INCONSISTENT_SALE:
      'Há venda maior que a quantidade em carteira. Confira as operações.',
    QUANTITY_MISMATCH:
      'O valor declarado mais as operações não bate com a quantidade atual do ativo. Falta alguma operação ou o valor declarado está diferente.',
    DUPLICATE_TICKER:
      'Este ativo está cadastrado mais de uma vez. Na declaração, some tudo em um item só.'
  }

  return messages[warning]
}

export const INCOME_SECTION_INFO: Record<
  TaxIncomeKind,
  { title: string; sheet: string }
> = {
  DIVIDEND: {
    title: 'Dividendos de ações',
    sheet: 'Rendimentos Isentos e Não Tributáveis'
  },
  FII_INCOME: {
    title: 'Rendimentos de FIIs',
    sheet: 'Rendimentos Isentos e Não Tributáveis'
  },
  JCP: {
    title: 'Juros sobre capital próprio (JCP)',
    sheet: 'Rendimentos Sujeitos à Tributação Exclusiva: use o valor líquido'
  },
  FOREIGN: {
    title: 'Dividendos do exterior',
    sheet:
      'Preencha dentro do próprio ativo, em Bens e Direitos: rendimento e imposto pago no exterior'
  },
  OTHER: {
    title: 'Outros proventos',
    sheet: 'Veja no informe da corretora em qual ficha entra'
  }
}

/** Avisos dos lançamentos que formam o total da seção */
export function getIncomeNotes({ kind, rows }: TaxIncomeSection): string[] {
  const count = (
    key: 'syncedEntries' | 'missingTaxes' | 'missingRates' | 'fallbackRates'
  ) => rows.reduce((sum, row) => sum + row[key], 0)
  const entries = (total: number) =>
    total === 1 ? '1 lançamento' : `${total} lançamentos`
  const notes: string[] = []

  const synced = count('syncedEntries')
  if (synced > 0) {
    notes.push(
      kind === 'DIVIDEND'
        ? `${entries(synced)} de importação automática, que não separa JCP de dividendo. Confira no informe se parte era JCP.`
        : `${entries(synced)} de importação automática. São estimativas: confira com o informe.`
    )
  }

  const missingTaxes = count('missingTaxes')
  if (missingTaxes > 0) {
    notes.push(
      `${entries(missingTaxes)} sem o imposto retido: o líquido pode estar maior que o real.`
    )
  }

  const missingRates = count('missingRates')
  if (missingRates > 0) {
    notes.push(`${entries(missingRates)} sem câmbio, fora da soma.`)
  }

  const fallbackRates = count('fallbackRates')
  if (fallbackRates > 0) {
    notes.push(
      `${entries(fallbackRates)} convertido pelo câmbio que você registrou, por falta da PTAX.`
    )
  }

  return notes
}

/** Dividendos do exterior por ativo: entram no item de Bens e Direitos */
export function getForeignIncomeByAsset(
  sections: TaxIncomeSection[]
): Map<string, TaxIncomeRow> {
  const foreign = sections.find(({ kind }) => kind === 'FOREIGN')

  return new Map(foreign?.rows.map((row) => [row.assetId, row]))
}

/** Ativo do exterior parado também precisa de edição se pagou dividendos */
export function needsEditing(
  item: TaxAssetItem,
  foreignIncome: Map<string, TaxIncomeRow>
): boolean {
  return item.status !== 'UNCHANGED' || foreignIncome.has(item.assetId)
}

/** Valor para colar no programa da Receita, sem R$ nem ponto de milhar */
export function toCopyAmount(value: number): string {
  return value.toFixed(2).replace('.', ',')
}

/** Aceita só dígitos e uma vírgula; o ponto digitado vira vírgula */
export function formatQuantityInput(value: string): string {
  const [integer, ...decimals] = value
    .replace(/\./g, ',')
    .replace(/[^\d,]/g, '')
    .split(',')

  return decimals.length > 0
    ? `${integer},${decimals.join('').slice(0, 8)}`
    : integer
}

export function parseQuantityInput(value: string): number | null {
  if (!/\d/.test(value)) return null

  return Number(value.replace(',', '.'))
}

/** Número para o campo de quantidade, sem notação científica */
export function toQuantityInput(value: number): string {
  return value.toLocaleString('pt-BR', {
    maximumFractionDigits: 8,
    useGrouping: false
  })
}
