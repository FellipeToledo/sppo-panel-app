import type {
  DeviationSeverity,
  DeviationType,
  VehiclePosition,
  VehicleStatus,
} from '@/api/types'
import { VEHICLE_STATUSES } from '@/api/types'

/** Rótulos em português, iguais aos do mapa do backend para não divergir. */
export const STATUS_LABELS: Record<VehicleStatus, string> = {
  IN_OPERATION: 'Em operação',
  IN_GARAGE: 'Na garagem',
  OUT_OF_ROUTE: 'Fora de rota',
  OUT_OF_MUNICIPALITY: 'Fora do município',
  SUSPICIOUS: 'Código suspeito',
  INVALID: 'Inválida',
  STALE: 'Posição obsoleta',
}

/**
 * Cor por status, via CSS var (definida em index.css nos dois modos).
 * A ordem de VEHICLE_STATUSES é a mesma que passou o validador em pares
 * adjacentes — não reordene sem re-rodar `validate_palette.js`.
 */
export const STATUS_COLOR_VAR: Record<VehicleStatus, string> = {
  IN_OPERATION: 'var(--status-in-operation)',
  IN_GARAGE: 'var(--status-in-garage)',
  OUT_OF_ROUTE: 'var(--status-out-of-route)',
  OUT_OF_MUNICIPALITY: 'var(--status-out-of-municipality)',
  SUSPICIOUS: 'var(--status-suspicious)',
  INVALID: 'var(--status-invalid)',
  STALE: 'var(--status-stale)',
}

/**
 * Grupo para o mapa. As 7 cores de status não se distinguem quando marcadores
 * se encostam (vermelho×verde dá ΔE 4.1 em deuteranopia), então o mapa pinta
 * apenas 3 grupos — que passam o validador em todos os pares — e o status
 * exato aparece por encoding secundário e no tooltip.
 */
export type StatusGroup = 'normal' | 'attention' | 'problem'

export const STATUS_GROUP: Record<VehicleStatus, StatusGroup> = {
  IN_OPERATION: 'normal',
  IN_GARAGE: 'normal',
  SUSPICIOUS: 'attention',
  STALE: 'attention',
  OUT_OF_MUNICIPALITY: 'attention',
  OUT_OF_ROUTE: 'problem',
  INVALID: 'problem',
}

export const DEVIATION_TYPE_LABELS: Record<DeviationType, string> = {
  ALERT: 'Alerta',
  CONFIRMED: 'Confirmado',
  RETURN: 'Retorno',
  CANCELLED: 'Cancelado',
}

export const SEVERITY_LABELS: Record<DeviationSeverity, string> = {
  LEVE: 'leve',
  MEDIO: 'médio',
  GRAVE: 'grave',
}

/**
 * Severidade usa a paleta de **status** (warning/serious/critical), que a skill
 * mantém fixa nos dois temas e reservada — nunca reaproveitada como série de
 * gráfico. Sempre acompanhada de rótulo.
 */
export const SEVERITY_COLOR_VAR: Record<DeviationSeverity, string> = {
  LEVE: 'var(--severity-leve)',
  MEDIO: 'var(--severity-medio)',
  GRAVE: 'var(--severity-grave)',
}

export interface FleetKpis {
  /** Veículos no snapshot atual. */
  total: number
  byStatus: Record<VehicleStatus, number>
  /**
   * Posições cuja linha não está no planejamento vigente — a rota **não foi
   * avaliada**. Vem da tag, não do status, e é contada à parte de propósito:
   * somar ao fora de rota transformaria "não sei" em "infrator".
   */
  routeNotPlanned: number
  /** Veículos com nome de garagem resolvido pela geofence oficial. */
  inGarageByGeofence: number
  byConsortium: { name: string; count: number }[]
}

const EMPTY_BY_STATUS = (): Record<VehicleStatus, number> =>
  Object.fromEntries(VEHICLE_STATUSES.map((s) => [s, 0])) as Record<VehicleStatus, number>

/** Deriva tudo do snapshot — nada aqui é acumulado entre ciclos. */
export function deriveFleetKpis(positions: VehiclePosition[]): FleetKpis {
  const byStatus = EMPTY_BY_STATUS()
  const consortiums = new Map<string, number>()
  let routeNotPlanned = 0
  let inGarageByGeofence = 0

  for (const p of positions) {
    byStatus[p.classificationStatus] = (byStatus[p.classificationStatus] ?? 0) + 1

    if (p.tags.includes('ROUTE_NOT_PLANNED')) routeNotPlanned++
    if (p.tags.includes('GARAGE_GEOFENCE')) inGarageByGeofence++

    const consortium = p.consortiumName ?? 'Sem consórcio'
    consortiums.set(consortium, (consortiums.get(consortium) ?? 0) + 1)
  }

  return {
    total: positions.length,
    byStatus,
    routeNotPlanned,
    inGarageByGeofence,
    byConsortium: [...consortiums.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
  }
}

/** Idade da posição em segundos, para sinalizar dado velho na tabela. */
export function positionAgeSeconds(position: VehiclePosition, now = Date.now()): number {
  return Math.max(0, Math.round((now - new Date(position.positionTimestamp).getTime()) / 1000))
}

export function formatAge(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}min`
  const hours = Math.floor(minutes / 60)
  return `${hours}h${String(minutes % 60).padStart(2, '0')}`
}
