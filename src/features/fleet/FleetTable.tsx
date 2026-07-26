import { useMemo, useState } from 'react'
import { Route } from 'lucide-react'
import type { VehiclePosition } from '@/api/types'
import { StatusBadge } from '@/components/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatAge, positionAgeSeconds } from '@/lib/status'
import { cn, formatNumber } from '@/lib/utils'

const PAGE_SIZE = 50

/**
 * Tabela da frota. Recebe as posições **já filtradas** — o filtro mora na
 * FilterBar e vale para o mapa também, então não pode ser estado interno daqui.
 */
export function FleetTable({
  positions,
  loading,
  activeDeviations,
}: {
  positions: VehiclePosition[] | undefined
  loading: boolean
  /** Veículos com episódio de desvio aberto, vindos do stream (§5). */
  activeDeviations?: Set<string>
}) {
  const [page, setPage] = useState(0)

  const rows = useMemo(
    () => [...(positions ?? [])].sort((a, b) => a.vehicleId.localeCompare(b.vehicleId)),
    [positions],
  )

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const visible = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)
  const now = Date.now()

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Frota
          <span className="text-text-muted ml-2 font-normal">
            {loading && !positions ? 'carregando…' : formatNumber(rows.length)}
          </span>
        </CardTitle>
      </CardHeader>

      <CardContent>
        <div className="border-border overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <caption className="sr-only">
              Veículos da frota SPPO com status de classificação, linha, idade da posição e
              operadora
            </caption>
            <thead className="bg-surface-2 text-text-secondary">
              <tr>
                <Th>Veículo</Th>
                <Th>Linha</Th>
                <Th>Status</Th>
                <Th align="right">Idade</Th>
                <Th align="right">Velocidade</Th>
                <Th>Consórcio</Th>
                <Th>Empresa</Th>
                <Th>Garagem</Th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-text-muted px-3 py-8 text-center">
                    {loading && !positions
                      ? 'Carregando a frota…'
                      : 'Nenhum veículo com esses filtros.'}
                  </td>
                </tr>
              ) : (
                visible.map((position) => {
                  const age = positionAgeSeconds(position, now)
                  return (
                    <tr key={position.vehicleId} className="border-border border-t">
                      <Td className="font-mono">{position.vehicleId}</Td>
                      <Td className="font-mono">{position.serviceCode ?? '—'}</Td>
                      <Td>
                        <span className="flex items-center gap-1.5">
                          <StatusBadge status={position.classificationStatus} />
                          {/* Desvio em curso é informação diferente de "fora de
                              rota agora": vem da máquina de estados (§5) e é
                              marcado com ícone + texto, não só com cor. */}
                          {activeDeviations?.has(position.vehicleId) ? (
                            <span
                              className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs whitespace-nowrap"
                              style={{
                                borderColor: 'var(--severity-grave)',
                                color: 'var(--text-secondary)',
                              }}
                              title="Episódio de desvio de itinerário aberto"
                            >
                              <Route className="size-3" aria-hidden="true" />
                              desviando
                            </span>
                          ) : null}
                        </span>
                      </Td>
                      <Td align="right" className={cn('tabular', age > 300 && 'text-text-muted')}>
                        {formatAge(age)}
                      </Td>
                      <Td align="right" className="tabular">
                        {position.speed === null ? '—' : `${Math.round(position.speed)} km/h`}
                      </Td>
                      {/* Nomes de operadora e garagem são longos e a tabela
                          divide a largura com a lista de desvios: corta com
                          ellipsis e o nome inteiro no title, em vez de sumir
                          na borda. */}
                      <Td title={position.consortiumName ?? undefined}>
                        <span className="block max-w-[16ch] truncate">
                          {position.consortiumName ?? '—'}
                        </span>
                      </Td>
                      <Td title={position.companyName ?? undefined}>
                        <span className="block max-w-[22ch] truncate">
                          {position.companyName ?? '—'}
                        </span>
                      </Td>
                      <Td title={position.garageName ?? undefined}>
                        <span className="block max-w-[20ch] truncate">
                          {position.garageName ?? '—'}
                        </span>
                      </Td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {pageCount > 1 ? (
          <div className="text-text-secondary mt-3 flex items-center justify-between text-xs">
            <span className="tabular">
              Página {safePage + 1} de {formatNumber(pageCount)}
            </span>
            <div className="flex gap-2">
              <PageButton disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>
                Anterior
              </PageButton>
              <PageButton
                disabled={safePage >= pageCount - 1}
                onClick={() => setPage(safePage + 1)}
              >
                Próxima
              </PageButton>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

function Th({
  children,
  align = 'left',
}: {
  children: React.ReactNode
  align?: 'left' | 'right'
}) {
  return (
    <th
      scope="col"
      className={cn(
        'px-3 py-2 text-xs font-medium whitespace-nowrap',
        align === 'right' ? 'text-right' : 'text-left',
      )}
    >
      {children}
    </th>
  )
}

function Td({
  children,
  align = 'left',
  className,
  title,
}: {
  children: React.ReactNode
  align?: 'left' | 'right'
  className?: string
  title?: string
}) {
  return (
    <td
      title={title}
      className={cn(
        'text-text-primary px-3 py-1.5 whitespace-nowrap',
        align === 'right' ? 'text-right' : 'text-left',
        className,
      )}
    >
      {children}
    </td>
  )
}

function PageButton({
  children,
  disabled,
  onClick,
}: {
  children: React.ReactNode
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="border-border bg-surface-1 text-text-primary hover:bg-surface-2 focus:ring-text-muted rounded-md border px-2.5 py-1 focus:ring-2 focus:ring-offset-1 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  )
}
