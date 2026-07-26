import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Junta classes resolvendo conflitos do Tailwind (padrão shadcn/ui). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const NUMBER_FORMAT = new Intl.NumberFormat('pt-BR')

export function formatNumber(value: number): string {
  return NUMBER_FORMAT.format(value)
}

/** Horário em BRT — a conversão de fuso acontece só na borda, como no backend. */
export function formatTimeBrt(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function formatPercent(part: number, total: number): string {
  if (total === 0) return '—'
  return `${((100 * part) / total).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
}
