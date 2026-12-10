/** O Fundamentus mostra 0 quando não tem o dado */
export function nonZero(value: number | null): number | null {
  return value === 0 ? null : value
}

/** "1.039.600.000,00" | "-3,56" | "8,72%" -> número */
export function parseBrazilianNumber(text: string): number | null {
  const normalized = text.replace(/%$/, '').replace(/\./g, '').replace(',', '.')

  if (!normalized || normalized === '-') {
    return null
  }

  const parsed = Number(normalized)

  return Number.isFinite(parsed) ? parsed : null
}

export function cleanText(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, '')).trim()
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
}

/** Nome do papel, no `title` da célula do ticker */
export function readTitle(html: string): string | null {
  return (
    decodeEntities(html.match(/title="([^"]*)"/i)?.[1]?.trim() ?? '') || null
  )
}
