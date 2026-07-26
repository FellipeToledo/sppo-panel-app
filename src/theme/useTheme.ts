import { useEffect, useState } from 'react'
import type { ThemeMode } from './colors'

function currentMode(): ThemeMode {
  const attribute = document.documentElement.getAttribute('data-theme')
  if (attribute === 'dark') return 'dark'
  if (attribute === 'light') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/**
 * Tema efetivo, com a mesma precedência do CSS: `data-theme` vence, e sem ele
 * vale a preferência do sistema. O mapa precisa disto porque recolore no
 * WebGL — não herda cor do CSS como o resto da interface.
 */
export function useTheme(): ThemeMode {
  const [mode, setMode] = useState<ThemeMode>(currentMode)

  useEffect(() => {
    const update = () => setMode(currentMode())

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', update)

    // O atributo pode mudar a qualquer momento (toggle de tema).
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })

    return () => {
      media.removeEventListener('change', update)
      observer.disconnect()
    }
  }, [])

  return mode
}
