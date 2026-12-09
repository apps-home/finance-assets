'use client'

import { Button } from '@lib/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@lib/ui/components/dialog'
import { FilterSelect } from '@lib/ui/components/FilterSelect'
import { useEffect, useState } from 'react'

import type { Category } from '@/features/categories/api/types'

interface AddToWishlistDialogProps {
  ticker: string | null
  categories: Category[]
  isPending: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (categoryId: string) => void
}

/** Escolha da categoria quando o usuário tem mais de uma de Ações BR */
export function AddToWishlistDialog({
  ticker,
  categories,
  isPending,
  onOpenChange,
  onConfirm
}: AddToWishlistDialogProps) {
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '')

  useEffect(() => {
    if (ticker) setCategoryId(categories[0]?.id ?? '')
  }, [ticker, categories])

  return (
    <Dialog open={!!ticker} onOpenChange={onOpenChange}>
      <DialogContent data-slot="add-to-wishlist-dialog" className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Adicionar {ticker} à wishlist</DialogTitle>
          <DialogDescription>
            Escolha a categoria de Ações BR em que o ativo vai ficar.
          </DialogDescription>
        </DialogHeader>

        <FilterSelect
          value={categoryId}
          onChange={setCategoryId}
          options={categories.map((category) => ({
            value: category.id,
            label: category.name
          }))}
          className="w-full"
        />

        <DialogFooter>
          <Button
            onClick={() => onConfirm(categoryId)}
            disabled={!categoryId || isPending}
          >
            Adicionar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
