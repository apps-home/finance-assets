import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'

import { queryClient } from '@/shared/providers/query-client'

import {
  deleteDeclaredPosition,
  getIncomeTaxReport,
  saveDeclaredPosition
} from '../api'
import type { SaveDeclaredPositionDTO } from '../api/types'

export const INCOME_TAX_QUERY_KEY = 'income-tax'

// 1. Queries
export function useIncomeTaxReport(year: number) {
  return useQuery({
    queryKey: [INCOME_TAX_QUERY_KEY, year],
    queryFn: () => getIncomeTaxReport(year),
    // Depende de operações e proventos editados em outras páginas
    refetchOnMount: 'always'
  })
}

// 2. Mutations
export function useSaveDeclaredPosition() {
  return useMutation({
    mutationFn: (dto: SaveDeclaredPositionDTO) => saveDeclaredPosition(dto),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [INCOME_TAX_QUERY_KEY] })
      toast.success('Valor declarado salvo!')
    },
    onError: (error: any) => {
      const message =
        error.response?.data?.message ||
        error.message ||
        'Erro ao salvar o valor declarado'
      toast.error(message)
    }
  })
}

export function useDeleteDeclaredPosition() {
  return useMutation({
    mutationFn: (id: string) => deleteDeclaredPosition(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [INCOME_TAX_QUERY_KEY] })
      toast.success('O valor voltou a ser calculado pelas operações.')
    },
    onError: (error: any) => {
      const message =
        error.response?.data?.message ||
        error.message ||
        'Erro ao remover o valor declarado'
      toast.error(message)
    }
  })
}
