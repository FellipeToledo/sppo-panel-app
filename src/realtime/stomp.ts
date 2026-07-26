import { Client, type IMessage } from '@stomp/stompjs'
import SockJS from 'sockjs-client'

/**
 * Cliente STOMP sobre SockJS — o backend registra o endpoint `/ws` com
 * `.withSockJS()`, então o transporte tem de ser SockJS, não WebSocket cru.
 *
 * Em desenvolvimento o caminho é relativo e o proxy do Vite encaminha; o
 * WebSocket do backend já aceita qualquer origem
 * (`setAllowedOriginPatterns("*")` em WebSocketConfig.java), então o cross-origin
 * aqui não é problema — diferente do REST.
 */

export type ConnectionState = 'connecting' | 'open' | 'down'

const WS_PATH = `${import.meta.env.VITE_API_BASE ?? ''}/ws`

export interface StompHandle {
  /** Assina um tópico. Devolve a função de cancelamento. */
  subscribe: <T>(topic: string, onMessage: (payload: T) => void) => () => void
  deactivate: () => void
}

export function createStompClient(onState: (state: ConnectionState) => void): StompHandle {
  const client = new Client({
    // SockJS negocia por HTTP antes de subir para WebSocket; por isso factory,
    // e não brokerURL.
    webSocketFactory: () => new SockJS(WS_PATH) as unknown as WebSocket,
    reconnectDelay: 5_000,
    heartbeatIncoming: 10_000,
    heartbeatOutgoing: 10_000,
    // O log padrão do stompjs é verborrágico; silenciado de propósito.
    debug: () => {},
    onConnect: () => onState('open'),
    onWebSocketClose: () => onState('down'),
    onStompError: () => onState('down'),
    onDisconnect: () => onState('down'),
  })

  onState('connecting')
  client.activate()

  return {
    subscribe: <T>(topic: string, onMessage: (payload: T) => void) => {
      // A assinatura só existe depois do CONNECT. Guardar a inscrição para
      // cancelar mesmo se ela nascer depois do unmount.
      let subscription: { unsubscribe: () => void } | undefined
      let cancelled = false

      const attach = () => {
        if (cancelled || !client.connected) return
        subscription = client.subscribe(topic, (message: IMessage) => {
          try {
            onMessage(JSON.parse(message.body) as T)
          } catch {
            // Mensagem malformada não derruba o stream: o backend já loga e
            // descarta do lado dele.
          }
        })
      }

      if (client.connected) {
        attach()
      } else {
        const previous = client.onConnect
        client.onConnect = (frame) => {
          previous?.(frame)
          attach()
        }
      }

      return () => {
        cancelled = true
        subscription?.unsubscribe()
      }
    },
    deactivate: () => {
      void client.deactivate()
    },
  }
}
