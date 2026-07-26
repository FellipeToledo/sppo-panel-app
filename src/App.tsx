import { Bus } from 'lucide-react'
import { usePollingStatus, useVehiclePositions } from '@/api/queries'
import { FleetTable } from '@/features/fleet/FleetTable'
import { OverviewKpis } from '@/features/overview/OverviewKpis'
import { PollingStatusLine } from '@/features/overview/PollingStatusLine'

export default function App() {
  // Sem filtro no servidor: os KPIs precisam da frota inteira, e a tabela
  // filtra em memória. Ver a nota em api/queries.ts.
  const fleet = useVehiclePositions()
  const polling = usePollingStatus()

  return (
    <div className="mx-auto flex min-h-full max-w-[1600px] flex-col gap-4 p-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="text-text-primary flex items-center gap-2 text-lg font-semibold">
            <Bus className="size-5" aria-hidden="true" />
            Painel SPPO
          </h1>
          <PollingStatusLine status={polling.data} isError={polling.isError} />
        </div>
      </header>

      <OverviewKpis positions={fleet.data} loading={fleet.isLoading} />

      {fleet.isError ? (
        <p
          className="border-border bg-surface-1 text-text-secondary rounded-xl border p-4 text-sm"
          role="alert"
        >
          Não foi possível carregar a frota: {(fleet.error as Error).message}. Confira se o
          backend está no ar em <code className="font-mono">localhost:8090</code> (ver{' '}
          <code className="font-mono">docs/rodar-local.md</code> no sppo-tracker-backend).
        </p>
      ) : (
        <FleetTable positions={fleet.data} loading={fleet.isLoading} />
      )}
    </div>
  )
}
