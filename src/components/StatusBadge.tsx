import type { VehicleStatus } from '@/api/types'
import { STATUS_COLOR_VAR, STATUS_LABELS } from '@/lib/status'
import { cn } from '@/lib/utils'

/**
 * Status com **marca colorida + rótulo**, nunca cor sozinha: parte da paleta
 * fica abaixo de 3:1 contra a superfície (o amarelo do código suspeito, por
 * exemplo), e o rótulo visível é justamente a compensação exigida.
 */
export function StatusBadge({
  status,
  className,
}: {
  status: VehicleStatus
  className?: string
}) {
  return (
    <span
      className={cn(
        'border-border bg-surface-2 text-text-secondary inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-xs whitespace-nowrap',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: STATUS_COLOR_VAR[status] }}
      />
      {STATUS_LABELS[status]}
    </span>
  )
}
