import type { StatusGroup } from '@/lib/status'

/**
 * As mesmas cores do `index.css`, em JS, porque o MapLibre resolve `paint` no
 * WebGL e **não** entende `var(--x)`. Se mudar num lugar, mude no outro — não há
 * como derivar automaticamente sem ler o CSS computado a cada repaint.
 *
 * Só os **3 grupos** entram no mapa: as 7 cores de status não se distinguem
 * quando marcadores se encostam (vermelho×verde ΔE 4.1 em deuteranopia). Estes
 * três passam o validador em todos os pares, em claro e escuro.
 */
export type ThemeMode = 'light' | 'dark'

export const GROUP_COLORS: Record<ThemeMode, Record<StatusGroup, string>> = {
  light: { normal: '#2a78d6', attention: '#1baf7a', problem: '#eb6834' },
  dark: { normal: '#3987e5', attention: '#199e70', problem: '#d95926' },
}

/** Severidade é paleta de status: fixa nos dois temas. */
export const SEVERITY_GRAVE = '#d03b3b'

/** Contorno do marcador — separa pontos que se encostam (spacer da skill). */
export const MARKER_STROKE: Record<ThemeMode, string> = {
  light: '#fcfcfb',
  dark: '#1a1a19',
}

export const GARAGE_COLORS: Record<ThemeMode, { fill: string; line: string }> = {
  light: { fill: '#4a3aa7', line: '#4a3aa7' },
  dark: { fill: '#9085e9', line: '#9085e9' },
}

export const GROUP_LABELS: Record<StatusGroup, string> = {
  normal: 'Em operação ou na garagem',
  attention: 'Atenção (suspeito, obsoleto, fora do município)',
  problem: 'Problema (fora de rota, inválida)',
}
