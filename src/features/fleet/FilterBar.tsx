import { Search, X } from 'lucide-react'
import type { VehiclePosition, VehicleStatus } from '@/api/types'
import { VEHICLE_STATUSES } from '@/api/types'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { STATUS_LABELS } from '@/lib/status'
import { formatNumber } from '@/lib/utils'

export const ALL_STATUS = '__all__'
export type StatusFilter = VehicleStatus | typeof ALL_STATUS

export interface FleetFilter {
  serviceQuery: string
  status: StatusFilter
}

export const EMPTY_FILTER: FleetFilter = { serviceQuery: '', status: ALL_STATUS }

/**
 * Aplica o filtro no cliente. A frota inteira já está em memória para os
 * indicadores, então filtrar aqui responde na hora e mantém mapa e tabela
 * exibindo exatamente o mesmo conjunto.
 */
export function applyFleetFilter(
  positions: VehiclePosition[] | undefined,
  filter: FleetFilter,
): VehiclePosition[] | undefined {
  if (!positions) return undefined
  const query = filter.serviceQuery.trim().toUpperCase()
  if (query === '' && filter.status === ALL_STATUS) return positions
  return positions.filter(
    (p) =>
      (filter.status === ALL_STATUS || p.classificationStatus === filter.status) &&
      (query === '' || (p.serviceCode ?? '').toUpperCase().includes(query)),
  )
}

/**
 * Filtros numa linha só, acima do mapa e da tabela — e **compartilhados** pelos
 * dois: mapa mostrando um conjunto e tabela outro seria a mesma pergunta com
 * duas respostas.
 */
export function FilterBar({
  filter,
  onChange,
  matched,
  total,
}: {
  filter: FleetFilter
  onChange: (filter: FleetFilter) => void
  matched: number
  total: number
}) {
  const filtering = filter.serviceQuery !== '' || filter.status !== ALL_STATUS

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Search
          className="text-text-muted pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          type="search"
          value={filter.serviceQuery}
          onChange={(event) => onChange({ ...filter, serviceQuery: event.target.value })}
          placeholder="Linha (ex.: 426)"
          aria-label="Filtrar por linha"
          className="border-border bg-surface-1 text-text-primary placeholder:text-text-muted focus:ring-text-muted h-9 w-44 rounded-md border pr-3 pl-8 text-sm focus:ring-2 focus:ring-offset-1 focus:outline-none"
        />
      </div>

      <div className="w-52">
        <Select
          value={filter.status}
          onValueChange={(value) => onChange({ ...filter, status: value as StatusFilter })}
        >
          <SelectTrigger aria-label="Filtrar por status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_STATUS}>Todos os status</SelectItem>
            {VEHICLE_STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {STATUS_LABELS[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtering ? (
        <button
          type="button"
          onClick={() => onChange(EMPTY_FILTER)}
          className="border-border bg-surface-1 text-text-secondary hover:bg-surface-2 focus:ring-text-muted flex h-9 items-center gap-1 rounded-md border px-2.5 text-sm focus:ring-2 focus:ring-offset-1 focus:outline-none"
        >
          <X className="size-3.5" aria-hidden="true" />
          Limpar
        </button>
      ) : null}

      <span className="text-text-muted tabular ml-auto text-xs" role="status">
        {filtering
          ? `${formatNumber(matched)} de ${formatNumber(total)} veículos`
          : `${formatNumber(total)} veículos`}
      </span>
    </div>
  )
}
