import { useEffect, useState } from 'react'
import type { RouteDeviationEvent } from '@/api/types'
import { useRealtime } from './RealtimeProvider'

const TOPIC = '/topic/route-deviations'

/** Quantos eventos manter na tela. O histórico completo está no REST. */
const MAX_EVENTS = 40

export interface DeviationStream {
  /** Mais recente primeiro. */
  events: RouteDeviationEvent[]
  /** Veículos com episódio de desvio aberto agora. */
  activeVehicles: Set<string>
}

/**
 * A máquina de desvio (§5) emite ALERT → CONFIRMED → RETURN/CANCELLED por
 * veículo. Os dois primeiros abrem um episódio; os dois últimos o encerram —
 * é assim que se sabe quem está desviando *agora*, e não apenas quem desviou.
 */
export function useDeviationStream(): DeviationStream {
  const { subscribe, state } = useRealtime()
  const [events, setEvents] = useState<RouteDeviationEvent[]>([])
  const [activeVehicles, setActiveVehicles] = useState<Set<string>>(new Set())

  useEffect(() => {
    const unsubscribe = subscribe<RouteDeviationEvent>(TOPIC, (event) => {
      setEvents((current) => [event, ...current].slice(0, MAX_EVENTS))

      setActiveVehicles((current) => {
        const opens = event.type === 'ALERT' || event.type === 'CONFIRMED'
        if (opens === current.has(event.vehicleId)) return current // nada muda
        const next = new Set(current)
        if (opens) next.add(event.vehicleId)
        else next.delete(event.vehicleId)
        return next
      })
    })

    return unsubscribe
  }, [subscribe, state])

  return { events, activeVehicles }
}
