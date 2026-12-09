'use client'

import { Button } from '@lib/ui/components/button'
import { Skeleton } from '@lib/ui/components/skeleton'
import { cn } from '@lib/ui/lib/utils'
import {
  ExternalLink,
  Loader2,
  RefreshCw,
  Sparkles,
  TriangleAlert
} from 'lucide-react'
import type { ReactNode } from 'react'

import type {
  ScreeningIndicatorKey,
  StockInsight,
  StockInsightResult
} from '../../api/types'
import {
  useRequestStockInsight,
  useStockInsight
} from '../../hooks/use-fundamentals'
import { formatFetchedAt } from '../../utils'

interface StockInsightSectionProps {
  ticker: string
  /** Rótulo de cada indicador (ex.: "Dividend Yield"), para as notas dos filtros */
  labels: Partial<Record<ScreeningIndicatorKey, string>>
  className?: string
}

/** Análise qualitativa feita por IA (Hermes): negócio, riscos e notícias */
export function StockInsightSection({
  ticker,
  labels,
  className
}: StockInsightSectionProps) {
  const { data, isLoading } = useStockInsight(ticker)
  const { mutate: request, isPending: isRequesting } = useRequestStockInsight()

  if (isLoading) {
    return <Skeleton className={cn('h-16 w-full rounded-lg', className)} />
  }

  // Agente não configurado no servidor (ou falha ao consultar): nada a mostrar
  if (!data || data.enabled === false) {
    return null
  }

  const { done, pending, failed } = data
  const running = !!pending || isRequesting

  return (
    <section
      data-slot="stock-insight-section"
      className={cn('space-y-3 rounded-lg border border-border p-3', className)}
    >
      <header className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 font-semibold text-foreground text-sm">
          <Sparkles className="size-4 text-primary" />
          Análise qualitativa
        </h3>
        {done && !running && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => request({ ticker, force: true })}
          >
            <RefreshCw className="size-3.5" />
            Refazer
          </Button>
        )}
      </header>

      {running && (
        <p className="flex items-center gap-2 rounded-md bg-muted/40 p-2 text-muted-foreground text-xs">
          <Loader2 className="size-3.5 shrink-0 animate-spin" />
          Analisando {ticker}. Isso leva alguns minutos; você pode fechar esta
          tela e receber o aviso quando ficar pronta.
        </p>
      )}

      {failed && !running && (
        <FailedInsight
          insight={failed}
          onRetry={() => request({ ticker, force: true })}
        />
      )}

      {done?.result && <InsightResult result={done.result} labels={labels} />}

      {done && (
        <p className="text-[10px] text-muted-foreground leading-snug">
          Gerada por IA em{' '}
          {formatFetchedAt(done.completedAt ?? done.requestedAt)} a partir de
          fontes públicas. Não é recomendação de investimento.
        </p>
      )}

      {!done && !running && !failed && (
        <div className="space-y-2">
          <p className="text-muted-foreground text-xs">
            Um agente de IA pesquisa a empresa (RI, resultados e notícias) e
            explica o que os números não mostram. Leva alguns minutos.
          </p>
          <Button size="sm" onClick={() => request({ ticker })}>
            <Sparkles className="size-3.5" />
            Analisar com IA
          </Button>
        </div>
      )}
    </section>
  )
}

function FailedInsight({
  insight,
  onRetry
}: {
  insight: StockInsight
  onRetry: () => void
}) {
  return (
    <div className="flex items-start justify-between gap-2 rounded-md bg-destructive/10 p-2 text-xs">
      <p className="flex items-start gap-1.5 text-destructive">
        <TriangleAlert className="mt-px size-3.5 shrink-0" />
        {insight.error ?? 'A análise falhou.'}
      </p>
      <Button size="sm" variant="outline" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  )
}

function InsightResult({
  result,
  labels
}: {
  result: StockInsightResult
  labels: StockInsightSectionProps['labels']
}) {
  // A API só grava https; a checagem aqui evita qualquer outro esquema no href
  const news = result.news.filter((item) => item.url.startsWith('https://'))

  return (
    <div className="space-y-3 text-xs">
      <InsightBlock title="O negócio">
        <p className="text-foreground leading-relaxed">
          {result.businessSummary}
        </p>
      </InsightBlock>

      <InsightList title="Pontos fortes" items={result.strengths} />
      <InsightList title="Riscos" items={result.risks} />

      {result.filterNotes.length > 0 && (
        <InsightBlock title="Sobre os filtros">
          <ul className="space-y-1">
            {result.filterNotes.map((note) => (
              <li key={note.key} className="text-foreground leading-relaxed">
                <span className="font-medium">
                  {labels[note.key] ?? note.key}:
                </span>{' '}
                {note.comment}
              </li>
            ))}
          </ul>
        </InsightBlock>
      )}

      {news.length > 0 && (
        <InsightBlock title="Notícias">
          <ul className="space-y-2">
            {news.map((item) => (
              <li key={item.url} className="space-y-0.5">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-start gap-1 font-medium text-primary hover:underline"
                >
                  {item.title}
                  <ExternalLink className="mt-0.5 size-3 shrink-0" />
                </a>
                <p className="text-muted-foreground leading-relaxed">
                  {item.date && `${item.date} · `}
                  {item.takeaway}
                </p>
              </li>
            ))}
          </ul>
        </InsightBlock>
      )}

      <InsightList title="Para investigar" items={result.questions} />
    </div>
  )
}

function InsightBlock({
  title,
  children
}: {
  title: string
  children: ReactNode
}) {
  return (
    <div className="space-y-1">
      <h4 className="font-semibold text-[10px] text-muted-foreground uppercase tracking-wide">
        {title}
      </h4>
      {children}
    </div>
  )
}

function InsightList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) {
    return null
  }

  return (
    <InsightBlock title={title}>
      <ul className="list-disc space-y-0.5 pl-4 text-foreground leading-relaxed">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </InsightBlock>
  )
}
