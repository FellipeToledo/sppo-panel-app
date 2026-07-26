/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origem da API. Vazio = caminho relativo, encaminhado pelo proxy do Vite. */
  readonly VITE_API_BASE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
