import { z } from 'zod'

import type { ScreeningIndicatorKey } from './screening-criteria'

const SCREENING_KEYS = [
  'dividendYield',
  'priceEarnings',
  'returnOnEquity',
  'netMargin',
  'netDebtToEbit',
  'profitCagr'
] as const satisfies readonly ScreeningIndicatorKey[]

const text = (max: number) => z.string().trim().min(1).max(max)

const newsSchema = z.object({
  title: text(300),
  url: z
    .url()
    .max(2000)
    .refine((url) => url.startsWith('https://'), 'URL must use https'),
  date: z.string().trim().max(40).optional(),
  takeaway: text(600)
})

const filterNoteSchema = z.object({
  key: z.enum(SCREENING_KEYS),
  comment: text(600)
})

/** Resultado da análise qualitativa, como o agente deve devolver */
export const stockInsightResultSchema = z.object({
  businessSummary: text(2000),
  strengths: z.array(text(600)).min(1).max(5),
  risks: z.array(text(600)).min(1).max(5),
  filterNotes: z.array(filterNoteSchema).max(6),
  news: z.array(newsSchema).max(5),
  questions: z.array(text(400)).max(5)
})

export type StockInsightResult = z.infer<typeof stockInsightResultSchema>

export type ParseAgentOutputResult =
  | { ok: true; result: StockInsightResult }
  | { ok: false; error: string }

const RESULT_BLOCK = /<result>([\s\S]*?)<\/result>/g
const MAX_LIST = 5

/** Pega o JSON do último bloco `<result>`; sem marcadores, aceita o texto inteiro se for um objeto */
function extractJson(output: string): string | null {
  const blocks = [...output.matchAll(RESULT_BLOCK)]
  const last = blocks.at(-1)?.[1]?.trim()

  if (last) {
    return last.replace(/^```(?:json)?\s*|\s*```$/g, '').trim()
  }

  const trimmed = output.trim()

  return trimmed.startsWith('{') && trimmed.endsWith('}') ? trimmed : null
}

/** Mantém só os itens da lista que passam no schema (ex.: notícia com URL inválida) */
function keepValid<T>(schema: z.ZodType<T>, items: unknown): T[] {
  if (!Array.isArray(items)) {
    return []
  }

  return items
    .map((item) => schema.safeParse(item))
    .filter((parsed) => parsed.success)
    .map((parsed) => parsed.data as T)
}

/**
 * Lê a resposta do agente. Notícias e notas fora do formato são descartadas
 * uma a uma; listas longas são cortadas. O resto precisa passar no schema.
 */
export function parseAgentOutput(output: string): ParseAgentOutputResult {
  const json = extractJson(output)

  if (!json) {
    return { ok: false, error: 'Resposta do agente sem o bloco <result>' }
  }

  let raw: unknown

  try {
    raw = JSON.parse(json)
  } catch {
    return { ok: false, error: 'Resposta do agente com JSON inválido' }
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Resposta do agente fora do formato' }
  }

  const data = raw as Record<string, unknown>
  const cut = (value: unknown) =>
    Array.isArray(value) ? value.slice(0, MAX_LIST) : value

  const parsed = stockInsightResultSchema.safeParse({
    businessSummary: data.businessSummary,
    strengths: cut(data.strengths),
    risks: cut(data.risks),
    filterNotes: keepValid(filterNoteSchema, data.filterNotes).slice(0, 6),
    news: keepValid(newsSchema, data.news).slice(0, MAX_LIST),
    questions: cut(data.questions ?? [])
  })

  if (!parsed.success) {
    return { ok: false, error: 'Resposta do agente fora do formato' }
  }

  return { ok: true, result: parsed.data }
}
