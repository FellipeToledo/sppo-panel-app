import type { RouteDeviationEvent } from '@/api/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DEVIATION_TYPE_LABELS, SEVERITY_COLOR_VAR, SEVERITY_LABELS } from '@/lib/status'
import { formatTimeBrt } from '@/lib/utils'

/**
 * Desvios que chegaram pelo stream nesta sessão. Não é histórico — o histórico
 * persistido está em `/api/v1/route-deviations`. Some no reload, de propósito:
 * aqui a pergunta é "o que está acontecendo agora".
 */
export function DeviationList({
  events,
  activeCount,
}: {
  events: RouteDeviationEvent[]
  activeCount: number
}) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle>
          Desvios de itinerário
          <span className="text-text-muted ml-2 font-normal">
            {activeCount > 0 ? `${activeCount} em curso` : 'nenhum em curso'}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1">
        {events.length === 0 ? (
          <p className="text-text-muted py-6 text-center text-sm">
            Nada ainda nesta sessão. Os eventos aparecem aqui quando a máquina de desvio dispara.
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {events.map((event, index) => (
              <li
                key={`${event.vehicleId}-${event.occurredAt}-${event.type}-${index}`}
                className="border-border flex items-center gap-2 border-b pb-1.5 text-xs last:border-b-0"
              >
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: event.severity
                      ? SEVERITY_COLOR_VAR[event.severity]
                      : 'var(--text-muted)',
                  }}
                />
                <span className="text-text-primary w-20 shrink-0 font-medium">
                  {DEVIATION_TYPE_LABELS[event.type]}
                </span>
                <span className="text-text-primary w-16 shrink-0 font-mono">{event.vehicleId}</span>
                <span className="text-text-secondary w-14 shrink-0 font-mono">
                  {event.serviceCode ?? '—'}
                </span>
                <span className="text-text-secondary tabular w-16 shrink-0 text-right">
                  {Math.round(event.distanceMeters)} m
                </span>
                <span className="text-text-muted shrink-0">
                  {event.severity ? SEVERITY_LABELS[event.severity] : ''}
                </span>
                <span className="text-text-muted tabular ml-auto shrink-0">
                  {formatTimeBrt(event.occurredAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
