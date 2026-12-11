'use client'

import { Tabs, TabsList, TabsTrigger } from '@lib/ui/components/tabs'
import { ScanSearch } from 'lucide-react'
import { parseAsStringLiteral, useQueryState } from 'nuqs'

import { FiiAnalysisPanel } from './FiiAnalysisPanel'
import { StockAnalysisPanel } from './StockAnalysisPanel'
import { UsAnalysisPanel } from './UsAnalysisPanel'

const CLASSES = ['acoes', 'fiis', 'us'] as const

const TITLES: Record<(typeof CLASSES)[number], string> = {
  acoes: 'Análise de Ações',
  fiis: 'Análise de FIIs',
  us: 'Análise de Ações US'
}

const PANELS: Record<(typeof CLASSES)[number], () => React.ReactNode> = {
  acoes: StockAnalysisPanel,
  fiis: FiiAnalysisPanel,
  us: UsAnalysisPanel
}

export default function AnalysisClient() {
  const [assetClass, setAssetClass] = useQueryState(
    'classe',
    parseAsStringLiteral(CLASSES).withDefault('acoes')
  )

  const Panel = PANELS[assetClass]

  return (
    <div
      data-slot="analysis-page"
      className="bg-background px-4 pt-4 pb-12 sm:px-6"
    >
      <div className="mx-auto max-w-screen-2xl space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-primary/10 p-3">
              <ScanSearch className="size-8 text-primary" />
            </div>
            <h1 className="font-bold text-2xl text-foreground sm:text-3xl">
              {TITLES[assetClass]}
            </h1>
          </div>

          <Tabs
            value={assetClass}
            onValueChange={(value) =>
              setAssetClass(value as (typeof CLASSES)[number])
            }
          >
            <TabsList>
              <TabsTrigger value="acoes" className="cursor-pointer text-xs">
                Ações
              </TabsTrigger>
              <TabsTrigger value="fiis" className="cursor-pointer text-xs">
                FIIs
              </TabsTrigger>
              <TabsTrigger value="us" className="cursor-pointer text-xs">
                Ações US
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <Panel />
      </div>
    </div>
  )
}
