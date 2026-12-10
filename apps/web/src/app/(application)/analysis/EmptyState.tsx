import { ScanSearch } from 'lucide-react'

export function EmptyState({
  title,
  description
}: {
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-border border-dashed py-16 text-center">
      <div className="mb-4 rounded-xl bg-muted/50 p-4">
        <ScanSearch className="size-10 text-muted-foreground/60" />
      </div>
      <h3 className="mb-1.5 font-semibold text-base text-foreground">
        {title}
      </h3>
      <p className="max-w-sm text-muted-foreground text-xs">{description}</p>
    </div>
  )
}
