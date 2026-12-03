export function formatQuantity(value: number, maximumFractionDigits = 5) {
  return value.toLocaleString('pt-BR', { maximumFractionDigits })
}

/** Número em pt-BR com casas decimais fixas (ex.: `9,46`) */
export function formatNumber(value: number, fractionDigits = 2) {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits
  })
}
