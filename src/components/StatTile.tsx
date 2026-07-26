import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/utils'

/**
 * Número-herói. A skill de dataviz é explícita: um valor único é um stat tile,
 * não um gráfico. O texto usa tokens de tinta; a identidade vem da barra
 * colorida à esquerda — nunca do número pintado.
 */
export function StatTile({
  label,
  value,
  hint,
  colorVar,
  icon,
  loading = false,
  emphasis = false,
}: {
  label: string
  value: number | null
  hint?: string
  /** CSS var da cor de identidade, ex.: `var(--status-out-of-route)`. */
  colorVar?: string
  icon?: ReactNode
  loading?: boolean
  /** Destaca o cartão — para o que o operador precisa ver primeiro. */
  emphasis?: boolean
}) {
  return (
    <Card className={cn('relative overflow-hidden', emphasis && 'ring-border ring-1')}>
      {colorVar ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1"
          style={{ backgroundColor: colorVar }}
        />
      ) : null}
      <div className="flex flex-col gap-1 py-4 pr-4 pl-5">
        <div className="text-text-secondary flex items-center gap-1.5 text-xs font-medium">
          {icon}
          <span>{label}</span>
        </div>
        <div className="text-text-primary tabular text-3xl leading-none font-semibold">
          {loading && value === null ? (
            <span className="bg-surface-2 inline-block h-8 w-16 animate-pulse rounded" />
          ) : (
            formatNumber(value ?? 0)
          )}
        </div>
        {hint ? <div className="text-text-muted text-xs">{hint}</div> : null}
      </div>
    </Card>
  )
}
