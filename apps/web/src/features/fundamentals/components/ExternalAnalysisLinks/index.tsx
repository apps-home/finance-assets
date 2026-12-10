import { Button } from '@lib/ui/components/button'
import { cn } from '@lib/ui/lib/utils'
import { ExternalLink } from 'lucide-react'

interface ExternalAnalysisLinksProps {
  ticker: string
  type?: 'STOCK' | 'FII'
  className?: string
}

/** Atalhos para a página do ativo no Status Invest e no Fundamentus */
export function ExternalAnalysisLinks({
  ticker,
  type = 'STOCK',
  className
}: ExternalAnalysisLinksProps) {
  const code = ticker.trim().toUpperCase()
  const section = type === 'FII' ? 'fundos-imobiliarios' : 'acoes'

  return (
    <div
      data-slot="external-analysis-links"
      className={cn('flex flex-wrap gap-2', className)}
    >
      <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
        <a
          href={`https://statusinvest.com.br/${section}/${code.toLowerCase()}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink className="size-3.5" />
          Analisar no Status Invest
        </a>
      </Button>
      <Button asChild variant="ghost" size="sm" className="gap-1.5 text-xs">
        <a
          href={`https://www.fundamentus.com.br/detalhes.php?papel=${encodeURIComponent(code)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink className="size-3.5" />
          Fundamentus
        </a>
      </Button>
    </div>
  )
}
