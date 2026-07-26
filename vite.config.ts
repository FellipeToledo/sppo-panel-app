import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// O backend não expõe CORS no REST (só o WebSocket aceita qualquer origem), então em
// desenvolvimento o dev server encaminha /api e /ws — no navegador tudo é mesma origem.
// BACKEND_URL permite apontar para outro host sem editar este arquivo.
const backend = process.env.BACKEND_URL ?? 'http://localhost:8090'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // sockjs-client (transporte exigido pelo /ws do backend) referencia `global`,
  // que não existe no browser sob ESM. Sem isto, quebra em runtime.
  define: { global: 'globalThis' },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: backend, changeOrigin: true },
      '/actuator': { target: backend, changeOrigin: true },
      // SockJS negocia por HTTP e sobe para WebSocket; ws:true cobre os dois.
      '/ws': { target: backend, changeOrigin: true, ws: true },
    },
  },
})
