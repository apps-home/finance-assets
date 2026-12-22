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
import { Input } from '@lib/ui/components/input'
import { Label } from '@lib/ui/components/label'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'

import { formatCurrencyInput } from '@/shared/utils/format-currency-input'
import { parseValue } from '@/shared/utils/parse-value'

import type { TaxAssetItem } from '../../api/types'
import {
  useDeleteDeclaredPosition,
  useSaveDeclaredPosition
} from '../../hooks/use-income-tax'
import {
  formatQuantityInput,
  parseQuantityInput,
  toCopyAmount,
  toQuantityInput
} from '../../utils'

interface DeclaredPositionDialogProps {
  /** Montar com `key` do ativo: os campos partem dos valores dele */
  item: TaxAssetItem
  /** Ano do 31/12 informado (o anterior ao ano-base) */
  year: number
  onClose: () => void
}

export function DeclaredPositionDialog({
  item,
  year,
  onClose
}: DeclaredPositionDialogProps) {
  const [quantity, setQuantity] = useState(
    toQuantityInput(item.previous.quantity)
  )
  const [cost, setCost] = useState(
    item.previous.costInBrl === null
      ? ''
      : formatCurrencyInput(toCopyAmount(item.previous.costInBrl))
  )

  const { mutateAsync: save, isPending: isSaving } = useSaveDeclaredPosition()
  const { mutateAsync: remove, isPending: isRemoving } =
    useDeleteDeclaredPosition()

  const isPending = isSaving || isRemoving
  const parsedQuantity = parseQuantityInput(quantity)
  const hadNone = parsedQuantity === 0
  const isValid = parsedQuantity !== null && (hadNone || cost !== '')

  async function runAndClose(action: () => Promise<void>) {
    try {
      await action()
      onClose()
    } catch {
      // o erro já é exibido pelo toast do hook de mutation
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()

    if (parsedQuantity === null || !isValid) return

    runAndClose(() =>
      save({
        assetId: item.assetId,
        year,
        quantity: parsedQuantity,
        costInBrl: hadNone ? 0 : parseValue(cost)
      })
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent
        data-slot="declared-position-dialog"
        className="sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle className="text-base">
            {item.ticker || item.name} em 31/12/{year}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Copie da sua declaração anterior. O ano seguinte passa a ser
            calculado a partir destes valores. Suas operações não mudam.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label
                htmlFor="declared-quantity"
                className="font-medium text-xs"
              >
                Quantidade *
              </Label>
              <Input
                id="declared-quantity"
                inputMode="decimal"
                value={quantity}
                onChange={(e) =>
                  setQuantity(formatQuantityInput(e.target.value))
                }
                disabled={isPending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="declared-cost" className="font-medium text-xs">
                Valor declarado (R$) *
              </Label>
              <Input
                id="declared-cost"
                inputMode="decimal"
                placeholder="0,00"
                value={hadNone ? '0,00' : cost}
                onChange={(e) => setCost(formatCurrencyInput(e.target.value))}
                disabled={isPending || hadNone}
              />
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Não tinha este ativo em 31/12/{year}? Informe quantidade 0.
          </p>

          <DialogFooter className="gap-2 pt-2">
            {item.declaredPreviousId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs"
                disabled={isPending}
                onClick={() =>
                  runAndClose(() => remove(item.declaredPreviousId as string))
                }
              >
                {isRemoving && <Loader2 className="size-3.5 animate-spin" />}
                Voltar ao cálculo automático
              </Button>
            )}
            <Button
              type="submit"
              size="sm"
              className="text-xs"
              disabled={isPending || !isValid}
            >
              {isSaving && <Loader2 className="size-3.5 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
