import { CircleHelp, TriangleAlert } from 'lucide-react'
import type { VehiclePosition } from '@/api/types'
import { StatTile } from '@/components/StatTile'
import { deriveFleetKpis } from '@/lib/status'
import { formatPercent } from '@/lib/utils'

export function OverviewKpis({
  positions,
  loading,
}: {
  positions: VehiclePosition[] | undefined
  loading: boolean
}) {
  const kpis = positions ? deriveFleetKpis(positions) : null
  const total = kpis?.total ?? 0

  return (
    <section aria-label="Indicadores da frota">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatTile
          label="Frota transmitindo"
          value={kpis?.total ?? null}
          hint="veículos no snapshot atual"
          loading={loading}
        />
        <StatTile
          label="Em operação"
          value={kpis?.byStatus.IN_OPERATION ?? null}
          hint={kpis ? formatPercent(kpis.byStatus.IN_OPERATION, total) : undefined}
          colorVar="var(--status-in-operation)"
          loading={loading}
        />
        <StatTile
          label="Fora de rota"
          value={kpis?.byStatus.OUT_OF_ROUTE ?? null}
          hint={kpis ? formatPercent(kpis.byStatus.OUT_OF_ROUTE, total) : undefined}
          colorVar="var(--status-out-of-route)"
          icon={<TriangleAlert className="size-3.5" aria-hidden="true" />}
          loading={loading}
          emphasis
        />
        <StatTile
          label="Na garagem"
          value={kpis?.byStatus.IN_GARAGE ?? null}
          hint={kpis ? `${kpis.inGarageByGeofence} pela geofence oficial` : undefined}
          colorVar="var(--status-in-garage)"
          loading={loading}
        />
        {/* Categoria própria de propósito: sem planejamento é "não avaliado",
            não infração. Somar ao fora de rota viraria falso positivo. */}
        <StatTile
          label="Sem planejamento"
          value={kpis?.routeNotPlanned ?? null}
          hint="rota não avaliada — linha fora do plano vigente"
          icon={<CircleHelp className="size-3.5" aria-hidden="true" />}
          loading={loading}
        />
        <StatTile
          label="Posição obsoleta"
          value={kpis?.byStatus.STALE ?? null}
          hint={kpis ? formatPercent(kpis.byStatus.STALE, total) : undefined}
          colorVar="var(--status-stale)"
          loading={loading}
        />
      </div>
    </section>
  )
}
