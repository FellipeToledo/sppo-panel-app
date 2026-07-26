# sppo-panel-app

Painel operacional da frota de ônibus do **SPPO (Rio de Janeiro)**. Consome o
[`sppo-tracker-backend`](https://github.com/FellipeToledo/sppo-tracker-backend), que ingere
o GPS da API pública da SMTR, classifica cada posição e distribui por REST, WebSocket e
métricas Prometheus.

React 19 · TypeScript · Vite 8 · Tailwind 4 · TanStack Query · componentes no estilo
shadcn/ui (Radix).

## Rodando

Precisa do backend no ar. O caminho mais curto é o stack Docker dele
(`docs/rodar-local.md` naquele repo):

```bash
# no sppo-tracker-backend
docker compose -f docker-compose.stack.yml --env-file .env.stack up -d --build

# aqui
npm install
npm run dev          # http://localhost:5173
```

Não precisa de `.env` para desenvolver: as chamadas saem como caminho relativo e o **dev
server encaminha** `/api`, `/actuator` e `/ws` para `localhost:8090`. Isso é de propósito —
o REST do backend **não expõe CORS** hoje (só o WebSocket faz
`setAllowedOriginPatterns("*")`), então mesma origem é o que funciona. Para apontar a outro
host: `BACKEND_URL=http://outro:8090 npm run dev`. Para consumir uma origem diferente em
produção, `VITE_API_BASE` — e aí o backend precisa de CORS.

```bash
npm run typecheck    # tsc --noEmit
npm run build        # tsc -b && vite build
npm run preview      # serve o dist
```

## O que o painel mostra

**Indicadores** — frota transmitindo, em operação, fora de rota, na garagem, sem
planejamento e posição obsoleta. **Frota** — tabela filtrável por linha e status, com idade
da posição, velocidade, consórcio, empresa e garagem. **Desvios de itinerário** — eventos
que chegam ao vivo, com severidade e distância, e quantos episódios estão em curso.
**Estado da ingestão** — resultado do último ciclo de coleta.

### Tempo real

A frota vem por **WebSocket/STOMP sobre SockJS** (`/ws`, os tópicos
`/topic/vehicle-positions` e `/topic/route-deviations`), com duas decisões que valem
registro:

- **O REST continua sendo reconcile, a cada 60 s.** O backend publica evento **só quando a
  posição muda**, então veículo parado ou que deixou de transmitir nunca apareceria pelo
  stream. O snapshot periódico é a verdade; o stream mantém a tela viva no intervalo. No
  merge, evento mais novo que o snapshot não é sobrescrito (compara `positionTimestamp`).
- **Os eventos entram em lote, uma vez por segundo.** Cada ciclo do backend despeja centenas
  de mensagens de uma vez (já vimos ~200 num lote); aplicar uma a uma re-renderizaria a
  tabela centenas de vezes em segundos.

O indicador de stream é separado do estado da coleta de propósito: são falhas diferentes —
o WebSocket pode cair com o backend saudável, e a coleta pode falhar com o stream de pé.

Duas coisas que o painel faz questão de não confundir:

- **"Sem planejamento" não é "fora de rota".** A tag `ROUTE_NOT_PLANNED` diz que a linha não
  está no planejamento vigente da SMTR, então a aderência **não foi avaliada**. Ela aparece
  em cartão próprio e nunca é somada ao fora de rota — senão "não sei" viraria "infrator".
- **Tela velha ≠ sistema quebrado.** O feed da SMTR é instável. Quando a coleta falha, a
  linha de estado diz isso explicitamente, em vez de deixar números velhos passando por
  atuais.

## Cores

As cores de status **não foram escolhidas a olho**: saem dos slots validados da skill
`dataviz` e passam o `validate_palette.js` (banda de luminosidade, piso de croma, separação
para daltonismo, piso de visão normal, contraste) em claro e escuro. A paleta do mapa
Thymeleaf do backend falha esse teste — `STALE` e `INVALID` ficam a ΔE 8.0 em visão normal,
ou seja, indistinguíveis mesmo sem daltonismo — e por isso não foi copiada.

Status nunca é comunicado por cor sozinha: sempre marca colorida **mais** rótulo.

Os tokens vivem em `src/index.css` (claro e escuro, respeitando `prefers-color-scheme` e o
atributo `data-theme`), e o mapeamento status → cor em `src/lib/status.ts`. Ao mexer na
ordem das cores, **re-rode o validador**.

## Estrutura

```
src/
├── api/        types.ts (espelha os DTOs do backend), client.ts, queries.ts
├── lib/        status.ts (rótulos, grupos, derivação dos KPIs), utils.ts
├── components/ ui/ (Radix + Tailwind), StatTile, StatusBadge
└── features/   overview/ (KPIs, estado da coleta), fleet/ (tabela)
```

`src/api/types.ts` é escrito à mão espelhando os DTOs Java — não há geração de código. Ao
mudar um DTO no backend, mude aqui.

## Roadmap

1. ✅ Esqueleto, indicadores e tabela da frota
2. ✅ Tempo real por WebSocket/STOMP (SockJS), com o REST como reconcile
3. Mapa em MapLibre GL com veículos e garagens
4. Gráficos (distribuição por status e consórcio, série da coleta) e alternância de tema
5. CORS no backend, para deploy em origem separada
