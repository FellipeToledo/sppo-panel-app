import type {
  Company,
  GarageCollection,
  PollingStatus,
  RouteDeviation,
  VehiclePosition,
  VehiclePositionFilters,
} from './types'

/**
 * Base da API. Vazio (o default) faz as chamadas saírem como caminho relativo,
 * que em desenvolvimento o proxy do Vite encaminha para o backend — evitando o
 * CORS, que o REST do backend não expõe. Em produção, servir o front atrás do
 * mesmo proxy do backend, ou apontar VITE_API_BASE para a origem dele.
 */
const BASE = import.meta.env.VITE_API_BASE ?? ''

/** Erro de API já legível: usa o `detail`/`title` do problem+json quando existe. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly url: string,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, params?: Record<string, string | undefined>): Promise<T> {
  const url = new URL(`${BASE}${path}`, window.location.origin)
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== '') url.searchParams.set(key, value)
  }

  const response = await fetch(url, { headers: { Accept: 'application/json' } })

  if (!response.ok) {
    // O backend responde erro como application/problem+json e nunca vaza stack.
    let detail = `HTTP ${response.status}`
    try {
      const problem = await response.json()
      detail = problem.detail ?? problem.title ?? detail
    } catch {
      /* corpo não-JSON: fica o status */
    }
    throw new ApiError(response.status, url.pathname, detail)
  }

  // 204 é resposta legítima em /gps-polling/status (nenhum ciclo rodou ainda).
  if (response.status === 204) return null as T

  return (await response.json()) as T
}

export const api = {
  /** Snapshot atual da frota classificada. Sem filtro, traz a frota inteira (~1.800). */
  vehiclePositions: (filters: VehiclePositionFilters = {}) =>
    request<VehiclePosition[]>('/api/v1/vehicle-positions/current', {
      serviceCode: filters.serviceCode,
      routeId: filters.routeId,
      classificationStatus: filters.classificationStatus,
    }),

  /** Histórico de eventos de desvio de itinerário. `limit` default do backend é 100. */
  routeDeviations: (params: { serviceCode?: string; limit?: number } = {}) =>
    request<RouteDeviation[]>('/api/v1/route-deviations', {
      serviceCode: params.serviceCode,
      limit: params.limit?.toString(),
    }),

  operators: () => request<Company[]>('/api/v1/operators'),

  /**
   * Geofences de garagem em GeoJSON (RFC 7946), 37 polígonos oficiais do
   * data.rio. Vem no padrão de propósito: ordem `[lon, lat]` fixada pela norma,
   * que é origem clássica de bug em polígono.
   */
  garages: () => request<GarageCollection>('/api/v1/garages'),

  /** `null` quando nenhum ciclo de polling rodou ainda (HTTP 204). */
  pollingStatus: () => request<PollingStatus | null>('/api/v1/gps-polling/status'),
}
