import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { VehiclePositionFilters } from './types'

/**
 * O backend faz polling na API da SMTR a cada ~30 s (janela de 90 s), então
 * refetch de 15 s já acompanha sem gerar carga inútil. Na fatia 2 isto vira
 * WebSocket e o REST fica só como carga inicial e reconcile.
 */
const REFETCH_MS = 15_000

export const queryKeys = {
  vehiclePositions: (filters: VehiclePositionFilters) => ['vehicle-positions', filters] as const,
  pollingStatus: ['polling-status'] as const,
  routeDeviations: (limit: number) => ['route-deviations', limit] as const,
  operators: ['operators'] as const,
  garages: ['garages'] as const,
}

/**
 * Geofences de garagem. Geometria oficial e praticamente estática (a camada do
 * data.rio é de 2021), então busca uma vez e fica em cache pela sessão.
 */
export function useGarages() {
  return useQuery({
    queryKey: queryKeys.garages,
    queryFn: () => api.garages(),
    staleTime: Infinity,
    gcTime: Infinity,
  })
}

/**
 * Snapshot da frota. Buscamos **sem filtro de status** de propósito: os KPIs
 * precisam da frota inteira, e filtrar no cliente evita uma requisição por
 * cartão. O filtro do servidor fica para quando a frota crescer.
 */
export function useVehiclePositions(filters: VehiclePositionFilters = {}) {
  return useQuery({
    queryKey: queryKeys.vehiclePositions(filters),
    queryFn: () => api.vehiclePositions(filters),
    refetchInterval: REFETCH_MS,
    // O snapshot anterior continua na tela enquanto o novo chega: sem piscar.
    placeholderData: (previous) => previous,
  })
}

export function usePollingStatus() {
  return useQuery({
    queryKey: queryKeys.pollingStatus,
    queryFn: () => api.pollingStatus(),
    refetchInterval: REFETCH_MS,
    placeholderData: (previous) => previous,
  })
}

export function useRouteDeviations(limit = 20) {
  return useQuery({
    queryKey: queryKeys.routeDeviations(limit),
    queryFn: () => api.routeDeviations({ limit }),
    refetchInterval: REFETCH_MS,
    placeholderData: (previous) => previous,
  })
}
