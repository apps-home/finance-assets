/** Análise concluída é reaproveitada por este tempo (a não ser que peçam para refazer) */
export const INSIGHT_TTL_MS = 7 * 24 * 60 * 60 * 1000

/** Análises novas que um usuário pode pedir em 24h */
export const INSIGHT_DAILY_LIMIT_PER_USER = 10

/** Intervalo entre consultas ao agente enquanto a análise roda */
export const INSIGHT_POLL_INTERVAL_MS = 15_000

/** Depois disso, a análise é interrompida e marcada como falha */
export const INSIGHT_DEADLINE_MS = 15 * 60 * 1000

/** Pendente além do prazo + esta folga é considerada perdida (job sumiu da fila) */
export const INSIGHT_STALE_GRACE_MS = 5 * 60 * 1000
