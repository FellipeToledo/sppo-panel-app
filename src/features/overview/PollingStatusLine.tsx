import { CircleAlert, CircleCheck, CircleSlash } from 'lucide-react'
import type { PollingStatus } from '@/api/types'
import { formatNumber, formatTimeBrt } from '@/lib/utils'

/**
 * Estado do último ciclo de ingestão. Existe porque o feed da SMTR é instável:
 * quando ele cai, a tela fica velha sem que nada esteja quebrado no backend —
 * e o operador precisa saber a diferença.
 */
export function PollingStatusLine({
  status,
  isError,
}: {
  status: PollingStatus | null | undefined
  isError: boolean
}) {
  if (isError) {
    return (
      <Line
        icon={<CircleSlash className="size-4" style={{ color: 'var(--status-invalid)' }} />}
        text="Backend inacessível — os números na tela são os do último carregamento."
      />
    )
  }

  if (status === undefined) {
    return <Line text="Consultando o estado da ingestão…" />
  }

  // 204: o backend subiu mas nenhum ciclo terminou ainda.
  if (status === null) {
    return <Line text="Nenhum ciclo de coleta concluído ainda." />
  }

  const failing = status.consecutiveFailures > 0 || status.outcome === 'FAILURE'

  return (
    <Line
      icon={
        failing ? (
          <CircleAlert className="size-4" style={{ color: 'var(--status-out-of-route)' }} />
        ) : (
          <CircleCheck className="size-4" style={{ color: 'var(--status-in-operation)' }} />
        )
      }
      text={
        failing
          ? `Coleta falhando — ${status.consecutiveFailures} ciclo(s) seguidos. ${
              status.errorMessage ?? 'A fonte da SMTR pode estar fora.'
            }`
          : `Último ciclo às ${formatTimeBrt(status.startedAt)} · ${formatNumber(
              status.receivedCount,
            )} posições recebidas`
      }
    />
  )
}

function Line({ icon, text }: { icon?: React.ReactNode; text: string }) {
  return (
    <p className="text-text-secondary flex items-center gap-1.5 text-xs" role="status">
      {icon}
      <span>{text}</span>
    </p>
  )
}
