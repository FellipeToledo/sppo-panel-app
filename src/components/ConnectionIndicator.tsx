import { Radio, RadioTower, Unplug } from 'lucide-react'
import type { ConnectionState } from '@/realtime/stomp'
import { formatNumber } from '@/lib/utils'

/**
 * Estado do stream — separado do estado da coleta (PollingStatusLine). São
 * falhas diferentes e o operador precisa distinguir: o WebSocket pode cair com
 * o backend inteiro saudável, e a coleta pode falhar com o WebSocket de pé.
 */
export function ConnectionIndicator({
  state,
  lastEventAt,
  lastBatchSize,
}: {
  state: ConnectionState
  lastEventAt: Date | null
  lastBatchSize: number
}) {
  const { icon, text, color } = describe(state, lastEventAt, lastBatchSize)

  return (
    <span
      className="border-border bg-surface-1 text-text-secondary inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs"
      role="status"
      aria-live="polite"
    >
      <span style={{ color }} aria-hidden="true" className="flex items-center">
        {icon}
      </span>
      {text}
    </span>
  )
}

function describe(state: ConnectionState, lastEventAt: Date | null, lastBatchSize: number) {
  if (state === 'open') {
    return {
      icon: <RadioTower className="size-3.5" />,
      color: 'var(--status-in-operation)',
      text: lastEventAt
        ? `Ao vivo · ${formatNumber(lastBatchSize)} atualizações às ${lastEventAt.toLocaleTimeString(
            'pt-BR',
            { hour: '2-digit', minute: '2-digit', second: '2-digit' },
          )}`
        : 'Ao vivo · aguardando o próximo ciclo',
    }
  }

  if (state === 'connecting') {
    return {
      icon: <Radio className="size-3.5 animate-pulse" />,
      color: 'var(--status-suspicious)',
      text: 'Conectando ao stream…',
    }
  }

  return {
    icon: <Unplug className="size-3.5" />,
    color: 'var(--status-invalid)',
    text: 'Stream caído — a tela atualiza só pelo reconcile',
  }
}
