import { useEffect, useMemo, useRef, useState } from 'react'
// MapLibre 6 não tem default export — só nomeados.
import {
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  type FilterSpecification,
  type GeoJSONSource,
  type MapLayerMouseEvent,
  type RasterTileSource,
  type StyleSpecification,
} from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { FeatureCollection, Point } from 'geojson'
import { useGarages } from '@/api/queries'
import type { VehiclePosition } from '@/api/types'
import { Card } from '@/components/ui/card'
import { STATUS_GROUP, STATUS_LABELS, formatAge, positionAgeSeconds } from '@/lib/status'
import {
  GARAGE_COLORS,
  GROUP_COLORS,
  GROUP_LABELS,
  MARKER_STROKE,
  SEVERITY_GRAVE,
  type ThemeMode,
} from '@/theme/colors'
import { useTheme } from '@/theme/useTheme'
import { formatNumber } from '@/lib/utils'

const OSM_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

/**
 * Basemap **raster**, com os dois temas no MESMO estilo.
 *
 * Duas decisões, ambas custaram depuração:
 *
 * 1. **Raster, não vetorial.** O plano previa o vetorial do OpenFreeMap com
 *    raster como fallback, e o fallback foi necessário: neste ambiente o estilo
 *    vetorial nunca completa (`isStyleLoaded()` fica `false`, sem emitir erro
 *    algum, e nenhum tile `.pbf` chega a ser pedido), enquanto raster carrega
 *    na hora. Isolado criando dois mapas com a *mesma* instância da lib, lado a
 *    lado — logo, não é o nosso código. Suspeita: interceptação TLS do
 *    antivírus local quebrando glyphs/sprite.
 * 2. **Um estilo só, alternando visibilidade — nunca `setStyle`.** Trocar o
 *    estilo a cada tema descarta sources e layers custom; o que sobra são
 *    referências órfãs em que `setData` não produz nada (o sintoma foi
 *    exatamente este: `getSource()` respondia, `querySourceFeatures` devolvia
 *    zero). Com os dois basemaps declarados de saída, o tema é um
 *    `visibility`, a troca é instantânea e as camadas de dados nunca morrem.
 */
const BASEMAP_TILES: Record<ThemeMode, string[]> = {
  light: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
  dark: ['https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'],
}

function basemapStyle(mode: ThemeMode): StyleSpecification {
  return {
    version: 8,
    sources: {
      [SRC_BASE]: {
        type: 'raster',
        tiles: BASEMAP_TILES[mode],
        tileSize: 256,
        maxzoom: 19,
        attribution: `${OSM_ATTRIBUTION} · © <a href="https://carto.com/attributions">CARTO</a>`,
      },
    },
    layers: [{ id: LYR_BASE, type: 'raster', source: SRC_BASE }],
  }
}

/** Enquadra o município do Rio — mesmo recorte do bbox de OUT_OF_MUNICIPALITY. */
const RIO_CENTER: [number, number] = [-43.45, -22.92]

const SRC_BASE = 'base'
const SRC_VEHICLES = 'vehicles'
const SRC_GARAGES = 'garages'
const LYR_BASE = 'base'
const LYR_GARAGE_FILL = 'garages-fill'
const LYR_GARAGE_LINE = 'garages-line'
const LYR_DEVIATING = 'vehicles-deviating'
const LYR_VEHICLES = 'vehicles-circle'

interface VehicleFeatureProps {
  vehicleId: string
  group: string
  statusLabel: string
  serviceCode: string
  consortium: string
  company: string
  garage: string
  age: string
  deviating: boolean
}

/**
 * Aplica o tema sem tocar no estilo: alterna qual basemap está visível e
 * recolore as camadas de dados. O mapa não herda as CSS vars do resto da
 * interface — cor no WebGL é valor literal.
 */
function applyBasemapTheme(map: MapLibreMap, mode: ThemeMode) {
  // Troca só as URLs das tiles: um source, uma layer, nada de visibility 'none'
  // (layer invisível não carrega tiles, e aí o estilo nunca fica "loaded").
  const base = map.getSource(SRC_BASE) as RasterTileSource | undefined
  base?.setTiles(BASEMAP_TILES[mode])

  const groups = GROUP_COLORS[mode]
  map.setPaintProperty(LYR_VEHICLES, 'circle-color', [
    'match',
    ['get', 'group'],
    'normal',
    groups.normal,
    'attention',
    groups.attention,
    'problem',
    groups.problem,
    groups.normal,
  ])
  map.setPaintProperty(LYR_VEHICLES, 'circle-stroke-color', MARKER_STROKE[mode])
  map.setPaintProperty(LYR_GARAGE_FILL, 'fill-color', GARAGE_COLORS[mode].fill)
  map.setPaintProperty(LYR_GARAGE_LINE, 'line-color', GARAGE_COLORS[mode].line)
}

function toFeatureCollection(
  positions: VehiclePosition[],
  activeDeviations: Set<string> | undefined,
  now: number,
): FeatureCollection<Point, VehicleFeatureProps> {
  return {
    type: 'FeatureCollection',
    features: positions.map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] },
      properties: {
        vehicleId: p.vehicleId,
        group: STATUS_GROUP[p.classificationStatus],
        statusLabel: STATUS_LABELS[p.classificationStatus],
        serviceCode: p.serviceCode ?? '—',
        consortium: p.consortiumName ?? '—',
        company: p.companyName ?? '—',
        garage: p.garageName ?? '—',
        age: formatAge(positionAgeSeconds(p, now)),
        deviating: activeDeviations?.has(p.vehicleId) ?? false,
      },
    })),
  }
}

export function FleetMap({
  positions,
  activeDeviations,
}: {
  positions: VehiclePosition[] | undefined
  activeDeviations?: Set<string>
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const modeRef = useRef<ThemeMode>('light')
  /** Vira `true` quando sources e layers existem — os efeitos de dados esperam. */
  const [ready, setReady] = useState(false)
  const [showGarages, setShowGarages] = useState(true)
  const mode = useTheme()
  const garages = useGarages()
  modeRef.current = mode

  const data = useMemo(
    () => toFeatureCollection(positions ?? [], activeDeviations, Date.now()),
    [positions, activeDeviations],
  )

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = new MapLibreMap({
      container: containerRef.current,
      style: basemapStyle(modeRef.current),
      center: RIO_CENTER,
      zoom: 9.6,
      attributionControl: { compact: true },
      // Só em dev: sem preservar o buffer, `captureScreenshot` devolve canvas
      // vazio e não há como conferir o mapa fora do navegador. Em produção fica
      // desligado, que é o default e o mais rápido.
      canvasContextAttributes: { preserveDrawingBuffer: import.meta.env.DEV },
    })
    mapRef.current = map
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')

    if (import.meta.env.DEV) {
      // Handle de inspeção para verificação automatizada (queryRenderedFeatures).
      ;(window as unknown as { __fleetMap?: MapLibreMap }).__fleetMap = map
    }

    // Erros do MapLibre não viram exceção: sem este handler, falha de tile
    // passa em silêncio e o mapa fica cinza sem explicação.
    map.on('error', (event) => {
      console.error('[maplibre]', event.error?.message ?? event.error ?? 'erro desconhecido')
    })

    /**
     * Sources e layers entram em `style.load`, **não** em `load`: `load` só
     * dispara quando todo o estilo terminou, e um recurso lento deixaria as
     * camadas sem nunca serem criadas. `style.load` também é o gancho certo
     * depois de um `setStyle` (troca de tema), que descarta o que era custom.
     */
    const setupLayers = () => {
      const current = modeRef.current

      map.addSource(SRC_GARAGES, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      map.addSource(SRC_VEHICLES, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })

      map.addLayer({
        id: LYR_GARAGE_FILL,
        type: 'fill',
        source: SRC_GARAGES,
        paint: { 'fill-color': GARAGE_COLORS[current].fill, 'fill-opacity': 0.18 },
      })
      map.addLayer({
        id: LYR_GARAGE_LINE,
        type: 'line',
        source: SRC_GARAGES,
        paint: {
          'line-color': GARAGE_COLORS[current].line,
          'line-width': 1,
          'line-opacity': 0.6,
        },
      })

      // Anel embaixo do ponto: encoding secundário para desvio em curso, que
      // não é a mesma informação que o status da posição.
      map.addLayer({
        id: LYR_DEVIATING,
        type: 'circle',
        source: SRC_VEHICLES,
        filter: ['==', ['get', 'deviating'], true] as FilterSpecification,
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 6, 14, 12],
          'circle-color': 'rgba(0,0,0,0)',
          'circle-stroke-color': SEVERITY_GRAVE,
          'circle-stroke-width': 2,
        },
      })

      map.addLayer({
        id: LYR_VEHICLES,
        type: 'circle',
        source: SRC_VEHICLES,
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            9,
            ['case', ['==', ['get', 'group'], 'problem'], 4, 3],
            14,
            ['case', ['==', ['get', 'group'], 'problem'], 8, 6],
          ],
          'circle-color': [
            'match',
            ['get', 'group'],
            'normal',
            GROUP_COLORS[current].normal,
            'attention',
            GROUP_COLORS[current].attention,
            'problem',
            GROUP_COLORS[current].problem,
            GROUP_COLORS[current].normal,
          ],
          // 1px da cor da superfície separa pontos que se encostam.
          'circle-stroke-color': MARKER_STROKE[current],
          'circle-stroke-width': 1,
        },
      })

      applyBasemapTheme(map, current)
      setReady(true)
    }

    map.once('style.load', setupLayers)
    if (map.isStyleLoaded()) setupLayers()

    // Popup por clique. Montado com DOM, não innerHTML: os textos vêm do
    // backend (nome de empresa, garagem) e não devem ser interpretados.
    const popup = new Popup({ closeButton: true, maxWidth: '280px' })
    map.on('click', LYR_VEHICLES, (event: MapLayerMouseEvent) => {
      const feature = event.features?.[0]
      if (!feature) return
      const props = feature.properties as unknown as VehicleFeatureProps
      const [lon, lat] = (feature.geometry as Point).coordinates

      const root = document.createElement('div')
      root.style.font = '12px ui-sans-serif, system-ui, sans-serif'
      const title = document.createElement('div')
      title.style.fontWeight = '600'
      title.style.marginBottom = '4px'
      title.textContent = `${props.vehicleId} · linha ${props.serviceCode}`
      root.appendChild(title)

      const rows: [string, string][] = [
        ['Status', props.statusLabel],
        ['Idade', props.age],
        ['Consórcio', props.consortium],
        ['Empresa', props.company],
        ['Garagem', props.garage],
      ]
      if (props.deviating) rows.push(['Desvio', 'episódio aberto'])

      for (const [label, value] of rows) {
        if (value === '—' && label === 'Garagem') continue
        const line = document.createElement('div')
        const strong = document.createElement('span')
        strong.style.opacity = '0.7'
        strong.textContent = `${label}: `
        line.appendChild(strong)
        line.appendChild(document.createTextNode(value))
        root.appendChild(line)
      }

      popup.setLngLat([lon, lat]).setDOMContent(root).addTo(map)
    })
    map.on('mouseenter', LYR_VEHICLES, () => {
      map.getCanvas().style.cursor = 'pointer'
    })
    map.on('mouseleave', LYR_VEHICLES, () => {
      map.getCanvas().style.cursor = ''
    })

    return () => {
      map.remove()
      mapRef.current = null
      setReady(false)
    }
    // Sem `mode` nas deps: o tema é visibilidade e cor (outro efeito), e
    // recriar o mapa jogaria fora o zoom e o enquadramento do operador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Tema: alterna qual basemap está visível e recolore as camadas de dados.
  // Nada de setStyle — ver a nota em basemapStyle().
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    applyBasemapTheme(map, mode)
  }, [mode, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    ;(map.getSource(SRC_VEHICLES) as GeoJSONSource | undefined)?.setData(data)
  }, [data, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !garages.data) return
    ;(map.getSource(SRC_GARAGES) as GeoJSONSource | undefined)?.setData(garages.data)
  }, [garages.data, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const visibility = showGarages ? 'visible' : 'none'
    map.setLayoutProperty(LYR_GARAGE_FILL, 'visibility', visibility)
    map.setLayoutProperty(LYR_GARAGE_LINE, 'visibility', visibility)
  }, [showGarages, ready])

  return (
    <Card className="relative overflow-hidden">
      <div
        ref={containerRef}
        className="h-[520px] w-full"
        role="application"
        aria-label="Mapa da frota"
      />

      {/* Legenda sempre presente: identidade nunca é só a cor. */}
      <div className="border-border bg-surface-1/95 absolute bottom-3 left-3 rounded-lg border p-2.5 text-xs backdrop-blur">
        <div className="text-text-secondary mb-1.5 font-medium">
          {formatNumber(data.features.length)} veículos no mapa
        </div>
        <ul className="flex flex-col gap-1">
          {(['problem', 'attention', 'normal'] as const).map((group) => (
            <li key={group} className="text-text-secondary flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: GROUP_COLORS[mode][group] }}
              />
              {GROUP_LABELS[group]}
            </li>
          ))}
          <li className="text-text-secondary flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full border-2"
              style={{ borderColor: SEVERITY_GRAVE }}
            />
            Desvio em curso
          </li>
        </ul>
        <p className="text-text-muted mt-1.5 max-w-[26ch]">
          O status exato aparece ao clicar — 7 cores não se distinguem quando os pontos se
          encostam.
        </p>
      </div>

      <label className="border-border bg-surface-1/95 text-text-secondary absolute top-3 left-3 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs backdrop-blur">
        <input
          type="checkbox"
          checked={showGarages}
          onChange={(event) => setShowGarages(event.target.checked)}
        />
        Mostrar garagens
      </label>
    </Card>
  )
}
