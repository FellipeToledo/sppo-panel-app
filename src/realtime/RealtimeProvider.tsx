import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createStompClient, type ConnectionState, type StompHandle } from './stomp'

interface RealtimeContextValue {
  state: ConnectionState
  subscribe: StompHandle['subscribe']
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null)

/**
 * Uma conexão STOMP para todo o app. Cada hook que assina um tópico reaproveita
 * este cliente — abrir uma conexão por componente multiplicaria o tráfego do
 * mesmo stream sem ganho nenhum.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ConnectionState>('connecting')
  const handleRef = useRef<StompHandle | null>(null)

  useEffect(() => {
    const handle = createStompClient(setState)
    handleRef.current = handle
    return () => {
      handleRef.current = null
      handle.deactivate()
    }
  }, [])

  const value = useMemo<RealtimeContextValue>(
    () => ({
      state,
      // Encaminha para o handle vivo; se ainda não existe, a assinatura é no-op
      // e o efeito do consumidor reexecuta quando o estado muda.
      subscribe: (topic, onMessage) => handleRef.current?.subscribe(topic, onMessage) ?? (() => {}),
    }),
    [state],
  )

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}

export function useRealtime(): RealtimeContextValue {
  const context = useContext(RealtimeContext)
  if (!context) throw new Error('useRealtime precisa estar dentro de <RealtimeProvider>')
  return context
}
