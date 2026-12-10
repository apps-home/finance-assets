import type { StockFundamentalsRecord } from './stock-fundamentals.repository'

export type ComplementaryIndicatorKey = keyof Pick<
  StockFundamentalsRecord,
  | 'priceToBook'
  | 'evToEbitda'
  | 'returnOnInvestedCapital'
  | 'revenueGrowth'
  | 'currentRatio'
  | 'payoutRatio'
  | 'cashConversion'
  | 'profitConcentration'
>

export interface ComplementaryIndicator {
  key: ComplementaryIndicatorKey
  label: string
  /** O que o indicador mostra, em uma frase */
  description: string
  unit: 'PERCENT' | 'MULTIPLE'
  value: number | null
  /** Período do valor (ex.: "em 2025") */
  note: string | null
  /** Valor que merece conferência */
  warning: string | null
}

/** Um trimestre com esse peso (%) no lucro de 12 meses costuma ter efeito não recorrente */
export const PROFIT_CONCENTRATION_WARNING_FROM = 45

/** Caixa livre abaixo desse percentual do lucro merece conferência */
export const CASH_CONVERSION_WARNING_BELOW = 50

type ComplementaryData = Pick<
  StockFundamentalsRecord,
  | ComplementaryIndicatorKey
  | 'netMargin'
  | 'earningsYear'
  | 'profitConcentrationQuarter'
>

/**
 * Informações além dos 6 filtros: não aprovam nem reprovam e não entram na
 * nota. Ajudam a interpretar o resultado e avisam quando algo merece conferência.
 */
export function buildComplementaryIndicators(
  data: ComplementaryData
): ComplementaryIndicator[] {
  const year = data.earningsYear ? `em ${data.earningsYear}` : null
  // Banco e seguradora (sem margem e sem EBITDA no Fundamentus): o caixa inclui
  // depósitos e aplicações de clientes, e a razão com o lucro não faz sentido
  const isFinancial = data.netMargin === null && data.evToEbitda === null
  const cashConversion = isFinancial ? null : data.cashConversion

  return [
    {
      key: 'priceToBook',
      label: 'P/VP',
      description: 'Preço da ação em relação ao patrimônio líquido por ação.',
      unit: 'MULTIPLE',
      value: data.priceToBook,
      note: null,
      warning:
        data.priceToBook !== null && data.priceToBook < 0
          ? 'Patrimônio líquido negativo: a empresa deve mais do que tem'
          : null
    },
    {
      key: 'evToEbitda',
      label: 'EV/EBITDA',
      description:
        'Valor da empresa, com a dívida, em relação à geração operacional.',
      unit: 'MULTIPLE',
      value: data.evToEbitda,
      note: null,
      warning: null
    },
    {
      key: 'returnOnInvestedCapital',
      label: 'ROIC',
      description:
        'Retorno sobre todo o capital investido, sem o efeito da dívida que pode inflar o ROE.',
      unit: 'PERCENT',
      value: data.returnOnInvestedCapital,
      note: null,
      warning: null
    },
    {
      key: 'revenueGrowth',
      label: 'Cresc. da receita',
      description: 'Crescimento anual da receita nos últimos 5 anos.',
      unit: 'PERCENT',
      value: data.revenueGrowth,
      note: 'em 5 anos',
      warning: null
    },
    {
      key: 'currentRatio',
      label: 'Liquidez corrente',
      description:
        'Bens e recebíveis de curto prazo divididos pelas contas de curto prazo.',
      unit: 'MULTIPLE',
      value: data.currentRatio,
      note: null,
      warning:
        data.currentRatio !== null && data.currentRatio < 1
          ? 'As contas de curto prazo são maiores que os recursos de curto prazo'
          : null
    },
    {
      key: 'payoutRatio',
      label: 'Payout',
      description: 'Parte do lucro do ano paga em proventos.',
      unit: 'PERCENT',
      value: data.payoutRatio,
      note: data.payoutRatio === null ? null : year,
      warning:
        data.payoutRatio !== null && data.payoutRatio > 100
          ? 'Pagou mais proventos do que lucrou no ano: o dividendo pode não se sustentar'
          : null
    },
    {
      key: 'cashConversion',
      label: 'Caixa livre / lucro',
      description: 'Quanto do lucro do ano virou caixa livre.',
      unit: 'PERCENT',
      value: cashConversion,
      note: cashConversion === null ? null : year,
      warning:
        cashConversion !== null &&
        cashConversion < CASH_CONVERSION_WARNING_BELOW
          ? 'Pouco do lucro virou caixa livre: comum em holdings e em fase de investimento, mas confira'
          : null
    },
    {
      key: 'profitConcentration',
      label: 'Maior trimestre',
      description: 'Peso do melhor trimestre no lucro dos últimos 12 meses.',
      unit: 'PERCENT',
      value: data.profitConcentration,
      note: data.profitConcentrationQuarter,
      warning: concentrationWarning(
        data.profitConcentration,
        data.profitConcentrationQuarter
      )
    }
  ]
}

function concentrationWarning(
  share: number | null,
  quarter: string | null
): string | null {
  if (share === null || share < PROFIT_CONCENTRATION_WARNING_FROM) {
    return null
  }

  if (share > 100) {
    return `Sem o ${quarter}, os últimos 12 meses dariam prejuízo: o P/L pode enganar`
  }

  return `O ${quarter} concentrou ${Math.round(share)}% do lucro de 12 meses: pode haver ganho não recorrente, e o P/L parecer menor do que é`
}
