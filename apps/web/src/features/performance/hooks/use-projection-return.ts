import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'finance-assets:projection-return'
const CHANGE_EVENT = 'finance-assets:projection-return-change'

function readStoredReturn(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/** Converte "12,5" em 12.5; vazio ou inválido vira `null` (segue o histórico) */
export function parseReturnInput(value: string | null): number | null {
  if (value === null || value.trim() === '') return null

  const parsed = Number(value.replace(',', '.'))

  return Number.isFinite(parsed) ? parsed : null
}

/**
 * Rentabilidade anual escolhida pelo usuário na Projeção, salva neste
 * navegador e lida também pelos Marcos patrimoniais. `null` segue o histórico
 * da carteira.
 */
export function useProjectionReturn() {
  const [value, setValue] = useState<string | null>(null)

  useEffect(() => {
    setValue(readStoredReturn())

    const sync = () => setValue(readStoredReturn())

    window.addEventListener(CHANGE_EVENT, sync)
    window.addEventListener('storage', sync)

    return () => {
      window.removeEventListener(CHANGE_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const update = useCallback((next: string | null) => {
    setValue(next)

    try {
      if (next === null) {
        window.localStorage.removeItem(STORAGE_KEY)
      } else {
        window.localStorage.setItem(STORAGE_KEY, next)
      }
      window.dispatchEvent(new Event(CHANGE_EVENT))
    } catch {
      // sem storage a taxa só não persiste
    }
  }, [])

  return [value, update] as const
}
