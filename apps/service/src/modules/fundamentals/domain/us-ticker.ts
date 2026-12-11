/** Ações US: até 5 letras, com a classe opcional (ex.: AAPL, BRK.B) */
export const US_TICKER_PATTERN = /^[A-Za-z]{1,5}([.-][A-Za-z])?$/

/** Forma única do símbolo: maiúsculas e classe com ponto (brk-b → BRK.B) */
export function normalizeUsTicker(ticker: string): string {
  return ticker.trim().toUpperCase().replace(/[-/]/, '.')
}
