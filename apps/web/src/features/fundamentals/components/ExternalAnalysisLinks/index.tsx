import { Button } from '@lib/ui/components/button'
import { cn } from '@lib/ui/lib/utils'
import { ExternalLink } from 'lucide-react'

interface ExternalAnalysisLinksProps {
  ticker: string
  type?: 'STOCK' | 'FII' | 'US'
  className?: string
}

const STATUS_INVEST_SECTIONS = {
  STOCK: 'acoes',
  FII: 'fundos-imobiliarios',
  US: 'acoes/eua'
}

/** Atalhos para o Status Invest e o Fundamentus (nos EUA, Yahoo Finance) */
export function ExternalAnalysisLinks({
  ticker,
  type = 'STOCK',
  className
}: ExternalAnalysisLinksProps) {
  const code = ticker.trim().toUpperCase()
  const secondary =
    type === 'US'
      ? {
          label: 'Yahoo Finance',
          // BRK.B → BRK-B
          href: `https://finance.yahoo.com/quote/${encodeURIComponent(code.replace('.', '-'))}`
        }
      : {
          label: 'Fundamentus',
          href: `https://www.fundamentus.com.br/detalhes.php?papel=${encodeURIComponent(code)}`
        }

  return (
    <div
      data-slot="external-analysis-links"
      className={cn('flex flex-wrap gap-2', className)}
    >
      <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
        <a
          href={`https://statusinvest.com.br/${STATUS_INVEST_SECTIONS[type]}/${code.toLowerCase()}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink className="size-3.5" />
          Analisar no Status Invest
        </a>
      </Button>
      <Button asChild variant="ghost" size="sm" className="gap-1.5 text-xs">
        <a href={secondary.href} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="size-3.5" />
          {secondary.label}
        </a>
      </Button>
    </div>
  )
}
