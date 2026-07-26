import { Suspense, lazy, useMemo, useState } from 'react'
import { Bus } from 'lucide-react'
import { usePollingStatus } from '@/api/queries'
import { ConnectionIndicator } from '@/components/ConnectionIndicator'
import { DeviationList } from '@/features/deviations/DeviationList'
import {
  EMPTY_FILTER,
  FilterBar,
  applyFleetFilter,
  type FleetFilter,
} from '@/features/fleet/FilterBar'
import { FleetTable } from '@/features/fleet/FleetTable'
import { OverviewKpis } from '@/features/overview/OverviewKpis'
import { PollingStatusLine } from '@/features/overview/PollingStatusLine'
import { useRealtime } from '@/realtime/RealtimeProvider'
import { useDeviationStream } from '@/realtime/useDeviationStream'
import { useFleetStream } from '@/realtime/useFleetStream'

/**
 * O MapLibre é o pedaço mais pesado do bundle (~1 MB). Carregado sob demanda, o
 * painel — indicadores e tabela — pinta antes de o mapa terminar de baixar.
 */
const FleetMap = lazy(() =>
  import('@/features/map/FleetMap').then((module) => ({ default: module.FleetMap })),
)

export default function App() {
  // A frota vem do stream, com o REST como reconcile periódico — o porquê está
  // em realtime/useFleetStream.ts.
  const fleet = useFleetStream()
  const deviations = useDeviationStream()
  const polling = usePollingStatus()
  const { state } = useRealtime()

  const [filter, setFilter] = useState<FleetFilter>(EMPTY_FILTER)
  const filtered = useMemo(() => applyFleetFilter(fleet.positions, filter), [fleet.positions, filter])

  return (
    <div className="mx-auto flex min-h-full max-w-[1600px] flex-col gap-4 p-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-text-primary flex items-center gap-2 text-lg font-semibold">
            <Bus className="size-5" aria-hidden="true" />
            Painel SPPO
          </h1>
          <PollingStatusLine status={polling.data} isError={polling.isError} />
        </div>
        <ConnectionIndicator
          state={state}
          lastEventAt={fleet.lastEventAt}
          lastBatchSize={fleet.lastBatchSize}
        />
      </header>

      {/* Os indicadores olham a frota INTEIRA de propósito: são o estado da
          operação, não do recorte que o operador está inspecionando. */}
      <OverviewKpis positions={fleet.positions} loading={fleet.loading} />

      {fleet.error ? (
        <p
          className="border-border bg-surface-1 text-text-secondary rounded-xl border p-4 text-sm"
          role="alert"
        >
          Não foi possível carregar a frota: {fleet.error.message}. Confira se o backend está no ar
          em <code className="font-mono">localhost:8090</code> (ver{' '}
          <code className="font-mono">docs/rodar-local.md</code> no sppo-tracker-backend).
        </p>
      ) : (
        <>
          <FilterBar
            filter={filter}
            onChange={setFilter}
            matched={filtered?.length ?? 0}
            total={fleet.positions?.length ?? 0}
          />

          <Suspense
            fallback={
              <div className="border-border bg-surface-1 text-text-muted flex h-[520px] items-center justify-center rounded-xl border text-sm">
                Carregando o mapa…
              </div>
            }
          >
            <FleetMap positions={filtered} activeDeviations={deviations.activeVehicles} />
          </Suspense>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <FleetTable
              positions={filtered}
              loading={fleet.loading}
              activeDeviations={deviations.activeVehicles}
            />
            <DeviationList
              events={deviations.events}
              activeCount={deviations.activeVehicles.size}
            />
          </div>
        </>
      )}
    </div>
  )
}
