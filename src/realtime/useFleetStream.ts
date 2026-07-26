import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { VehiclePosition } from '@/api/types'
import { useRealtime } from './RealtimeProvider'

/**
 * Reconcile pelo REST. Precisa existir mesmo com o WebSocket ligado: o backend
 * publica evento **só quando a posição muda**, então veículo parado ou sem
 * transmitir nunca apareceria pelo stream. O REST é a verdade periódica; o
 * stream é o que mantém a tela viva entre reconciles.
 */
const RECONCILE_MS = 60_000

/**
 * Os eventos chegam em rajada (~1.000 por ciclo do backend). Aplicar cada um
 * direto no estado re-renderizaria a tabela mil vezes em poucos segundos, então
 * eles vão para um buffer e entram de uma vez por segundo.
 */
const FLUSH_MS = 1_000

const TOPIC = '/topic/vehicle-positions'

function isNewer(candidate: VehiclePosition, current: VehiclePosition | undefined): boolean {
  if (!current) return true
  return Date.parse(candidate.positionTimestamp) >= Date.parse(current.positionTimestamp)
}

export interface FleetStream {
  positions: VehiclePosition[] | undefined
  loading: boolean
  error: Error | null
  /** Quando o último evento do stream foi aplicado — nulo antes do primeiro. */
  lastEventAt: Date | null
  /** Quantos veículos mudaram no último lote aplicado. */
  lastBatchSize: number
}

export function useFleetStream(): FleetStream {
  const { subscribe, state } = useRealtime()
  const [fleet, setFleet] = useState<Map<string, VehiclePosition> | null>(null)
  const [lastEventAt, setLastEventAt] = useState<Date | null>(null)
  const [lastBatchSize, setLastBatchSize] = useState(0)

  const snapshot = useQuery({
    queryKey: ['fleet-snapshot'],
    queryFn: () => api.vehiclePositions(),
    refetchInterval: RECONCILE_MS,
    placeholderData: (previous) => previous,
  })

  // Reconcile: o snapshot do servidor entra sem apagar eventos mais recentes
  // que já chegaram pelo stream (comparação por positionTimestamp).
  useEffect(() => {
    if (!snapshot.data) return
    setFleet((current) => {
      const merged = new Map<string, VehiclePosition>()
      for (const position of snapshot.data) merged.set(position.vehicleId, position)
      if (current) {
        for (const [vehicleId, streamed] of current) {
          if (isNewer(streamed, merged.get(vehicleId))) merged.set(vehicleId, streamed)
        }
      }
      return merged
    })
  }, [snapshot.data])

  // Stream: acumula e aplica em lote.
  const buffer = useRef<VehiclePosition[]>([])

  useEffect(() => {
    const unsubscribe = subscribe<VehiclePosition>(TOPIC, (position) => {
      buffer.current.push(position)
    })

    const timer = setInterval(() => {
      if (buffer.current.length === 0) return
      const batch = buffer.current
      buffer.current = []

      setFleet((current) => {
        const next = new Map(current ?? [])
        for (const position of batch) {
          if (isNewer(position, next.get(position.vehicleId))) {
            next.set(position.vehicleId, position)
          }
        }
        return next
      })
      setLastEventAt(new Date())
      setLastBatchSize(batch.length)
    }, FLUSH_MS)

    return () => {
      unsubscribe()
      clearInterval(timer)
    }
    // `state` entra para reassinar quando a conexão se restabelece: o handle do
    // provider só existe depois do CONNECT.
  }, [subscribe, state])

  return {
    positions: fleet ? [...fleet.values()] : undefined,
    loading: snapshot.isLoading && !fleet,
    error: (snapshot.error as Error | null) ?? null,
    lastEventAt,
    lastBatchSize,
  }
}
