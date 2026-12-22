import { apiClient } from '@/infrastructure/services/api-client'

import type { IncomeTaxReport, SaveDeclaredPositionDTO } from './types'

const BASE_URL = '/income-tax'

/**
 * Bens e Direitos e proventos de um ano-base
 */
export async function getIncomeTaxReport(
  year: number
): Promise<IncomeTaxReport> {
  const response = await apiClient.get<IncomeTaxReport>(BASE_URL, {
    params: { year }
  })
  return response.data
}

/**
 * Informa o que foi declarado de um ativo em 31/12 de um ano encerrado
 */
export async function saveDeclaredPosition(
  data: SaveDeclaredPositionDTO
): Promise<void> {
  await apiClient.put(`${BASE_URL}/declared-positions`, data)
}

/**
 * Remove o valor informado e volta ao cálculo pelas operações
 */
export async function deleteDeclaredPosition(id: string): Promise<void> {
  await apiClient.delete(`${BASE_URL}/declared-positions/${id}`)
}
