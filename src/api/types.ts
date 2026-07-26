/**
 * Espelha os DTOs do sppo-tracker-backend. Ao mudar lá, mude aqui — não há
 * geração de código no meio. Fontes:
 *   infrastructure/adapter/in/rest/dto/VehiclePositionResponse.java
 *   infrastructure/adapter/in/rest/dto/RouteDeviationHistoryResponse.java
 *   infrastructure/adapter/in/rest/dto/PollingStatusResponse.java
 *   domain/.../VehiclePositionStatus.java, ClassificationTag.java
 */

/** Um status por posição, decidido por precedência fixa (regras de negócio §4.2). */
export const VEHICLE_STATUSES = [
  'IN_OPERATION',
  'IN_GARAGE',
  'OUT_OF_ROUTE',
  'OUT_OF_MUNICIPALITY',
  'SUSPICIOUS',
  'INVALID',
  'STALE',
] as const

export type VehicleStatus = (typeof VEHICLE_STATUSES)[number]

/**
 * Tags acumuladas na classificação (§4.5). Diferente do status: uma posição
 * pode carregar várias.
 *
 * ⚠️ `ROUTE_NOT_PLANNED` significa **não avaliado** — a linha não está no
 * planejamento vigente, então não se afirma que o veículo saiu da rota.
 * Nunca somar ao fora de rota.
 */
export type ClassificationTag =
  | 'INVALID_COORDINATES'
  | 'OUT_OF_MUNICIPALITY'
  | 'GARAGE_GEOFENCE'
  | 'IN_GARAGE'
  | 'SUSPICIOUS_SERVICE_CODE'
  | 'STALE'
  | 'OUT_OF_ROUTE'
  | 'ROUTE_NOT_PLANNED'

export interface VehiclePosition {
  vehicleId: string
  serviceCode: string | null
  directionCode: string | null
  routeId: string | null
  tripId: string | null
  shapeId: string | null
  latitude: number
  longitude: number
  speed: number | null
  heading: number | null
  /** ISO-8601 em UTC — o backend converte só na borda. */
  positionTimestamp: string
  sentTimestamp: string | null
  serverTimestamp: string | null
  receivedAt: string
  source: string
  classificationStatus: VehicleStatus
  valid: boolean
  insideMunicipality: boolean
  insideGarage: boolean
  /**
   * Booleano sem tri-estado: quando as tags trazem `ROUTE_NOT_PLANNED`,
   * `false` quer dizer "não constatado fora da rota", não "fora da rota".
   */
  onRoute: boolean
  tags: ClassificationTag[]
  consortiumName: string | null
  companyName: string | null
  /** Só vem preenchido quando a tag `GARAGE_GEOFENCE` casou. */
  garageName: string | null
}

export type DeviationType = 'ALERT' | 'CONFIRMED' | 'RETURN' | 'CANCELLED'
export type DeviationSeverity = 'LEVE' | 'MEDIO' | 'GRAVE'

/** Linha do histórico REST (`/api/v1/route-deviations`) — tem `id` persistido. */
export interface RouteDeviation {
  id: number
  vehicleId: string
  serviceCode: string | null
  routeId: string | null
  type: DeviationType | null
  severity: DeviationSeverity | null
  distanceMeters: number | null
  occurredAt: string
}

/**
 * Evento publicado em `/topic/route-deviations` (`RouteDeviationMessage.java`).
 * **Não é o mesmo formato do histórico:** não tem `id`, `distanceMeters` nunca é
 * nulo, e o DTO é `@JsonInclude(NON_NULL)` — campos nulos vêm ausentes.
 */
export interface RouteDeviationEvent {
  vehicleId: string
  serviceCode?: string
  routeId?: string
  type: DeviationType
  severity?: DeviationSeverity
  distanceMeters: number
  occurredAt: string
}

export type PollingOutcome = 'SUCCESS' | 'FAILURE' | 'SKIPPED'

export interface PollingStatus {
  outcome: PollingOutcome
  skipReason: string | null
  windowStart: string
  windowEnd: string
  receivedCount: number
  consecutiveFailures: number
  startedAt: string
  /** Duração ISO-8601, ex.: `PT6.752S`. */
  duration: string
  errorMessage: string | null
}

export interface Company {
  companyPrefix: string
  companyName: string
  consortiumName: string | null
}

/** Propriedades de cada geofence de garagem (`GarageCollectionResponse.java`). */
export interface GarageProperties {
  id: string
  name: string
  address?: string | null
  neighborhood?: string | null
  pointCount?: number | null
}

/**
 * GeoJSON das garagens. Tipado com `geojson` (vem com o maplibre-gl) para o
 * MapLibre aceitar sem cast.
 */
export type GarageCollection = import('geojson').FeatureCollection<
  import('geojson').Polygon | import('geojson').MultiPolygon,
  GarageProperties
>

export interface VehiclePositionFilters {
  serviceCode?: string
  routeId?: string
  classificationStatus?: VehicleStatus
}
