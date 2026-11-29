# SPEC-16 — Tempo real com Socket.IO

> Depende de: 13 · Desbloqueia: 17, 18

## Objetivo

Cliente `socket.io-client` real conectado ao servidor simulado pelo MSW, com eventos versionados, tolerância a duplicatas e eventos antigos, reconciliação com REST após reconexão, isolamento por sessão e liberação de listeners. Implementa `nft.updated` (catálogo, detalhe, carrinho) e a infraestrutura que `order.updated` usa na SPEC-18. Atende §7 e os testes §9.9 e §9.10. Eliminatório: eventos nunca simulados diretamente na UI.

## Estrutura

```text
src/realtime/
  socket-client.ts     cria/destrói a instância io() por sessão
  event-router.ts      valida (zod), deduplica, verifica versão, despacha para assinantes
  dedupe.ts            LRU de ids vistos (por sessão)
  version-guard.ts     última versão aplicada por recurso (por sessão)
  connection-state.ts  'connecting' | 'connected' | 'reconnecting' | 'offline'
  realtime-provider.tsx  liga o ciclo de vida à sessão
src/facades/realtime/
  use-realtime-status.ts       status para UI (banner offline)
  use-realtime-subscription.ts hook genérico com cleanup
src/facades/<domínio>/<domínio>.events.ts   reação de cada domínio
```

## Cliente

```ts
export function createSocket(token: string | null) {
  return io(env.VITE_SOCKET_URL, {
    transports: ['websocket'],            // exigência do binding MSW (SPEC-06)
    query: token ? { token } : {},
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
    randomizationFactor: 0,               // determinístico nos testes
    autoConnect: true,
  });
}
```

Ciclo de vida (`RealtimeProvider`, montado dentro do `SessionProvider`):

- Visitante: conecta sem token (recebe só eventos públicos).
- Login, logout, expiração ou troca de usuário: `resetSession()` → `socket.removeAllListeners()`, `socket.disconnect()`, limpa `dedupe` e `version-guard`, cria nova instância com o novo token. Eventos que chegarem da instância antiga são ignorados (cada instância carrega um `sessionEpoch`; o router descarta eventos de epoch diferente).
- Unmount do provider: desconecta e remove listeners.

## Roteamento de eventos

```ts
function handleIncoming(raw: unknown, epoch: number) {
  if (epoch !== currentEpoch) return;                                   // sessão anterior
  const event = RealtimeEventSchema.safeParse(raw); if (!event.success) return log('contract', raw);
  const e = event.data;
  if (e.audience.scope === 'user' && e.audience.userId !== session.userId) return;   // defesa extra
  if (dedupe.seen(e.id)) return;                                        // duplicata: não reaplica efeitos
  const key = `${e.resource.type}:${e.resource.id}`;
  if (!versionGuard.isNewer(key, e.version)) return;                    // antigo: não regride
  versionGuard.set(key, e.version); dedupe.add(e.id);
  subscribers.get(e.type)?.forEach((fn) => fn(e));
}
```

- O `version-guard` também é alimentado pelas respostas REST (ao carregar um NFT com `version: 7`, eventos com versão ≤ 7 são ignorados). Facades chamam `versionGuard.observe(key, version)` no `select`/`onSuccess`.
- `useRealtimeSubscription(type, handler)` registra no `useEffect` e devolve cleanup; nada de listener direto no socket fora do router.

## `nft.updated` → efeitos por domínio

`facades/catalog/catalog.events.ts`, `facades/nft/nft.events.ts`, `facades/cart/cart.events.ts`, registrados uma vez no `RealtimeProvider`:

| Cache | Efeito |
| --- | --- |
| `['public','nfts','list', *]` | `setQueriesData`: atualiza `price` e `version` do item, se presente e com versão menor |
| `['public','nfts','detail', id]` | `setQueryData`: preço, disponibilidade por edição, versão |
| `['cart', scope]` | se o NFT está no carrinho: `invalidateQueries` do carrinho (servidor recalcula `issues`) e da cotação; marca `quote.isStale = true` |
| Anúncio | Se o NFT está no carrinho ou é o detalhe aberto: `RealtimeChangeBanner` + `aria-live="polite"`: "O preço de Emerald Ape #042 mudou de 1.19 para 1.31 ETH." / "A edição 1/50 de … esgotou." |

Atualizações por evento não disparam toast repetido para o mesmo recurso em menos de 3s (agrupar).

## Reconexão e reconciliação

- `connection-state` reflete `connect`, `disconnect`, `reconnect_attempt`, `connect_error`.
- `OfflineBanner` (não bloqueante, `role="status"`): "Conexão em tempo real perdida. Tentando reconectar…"; some ao reconectar.
- Ao reconectar (qualquer `connect` após um `disconnect`): `queryClient.invalidateQueries({ refetchType: 'active', predicate })` para catálogo/detalhe ativos, carrinho, cotação e pedidos `pending` — o REST é a fonte da verdade; o `version-guard` é atualizado pelas respostas.
- Enquanto desconectado, pedido pendente continua com polling (SPEC-18), então nada se perde.
- `online`/`offline` do navegador também disparam reconciliação.

## Cenário obrigatório (§7)

1. NFT no carrinho. 2. Preço/disponibilidade muda (controle do mock → banco → `nft.updated`). 3. Interface informa e atualiza o resumo (nova cotação). 4. Checkout impede confirmação com cotação desatualizada (SPEC-17 usa `quote.isStale` e o hash da cotação).

## Storybook

`Feedback/RealtimeChangeBanner` (PriceUp, PriceDown, SoldOut, Multiple), `Feedback/OfflineBanner` (Reconnecting, Offline). `Pages/Cart` com `play` que dispara `__kurioMocks.nft.update` (story de integração usando o socket simulado).

## Testes unitários

- `realtime/dedupe.test.ts`: mesmo id ignorado; LRU expulsa os mais antigos sem crescer indefinidamente.
- `realtime/version-guard.test.ts`: aceita versão maior; ignora igual e menor; `observe` vindo do REST eleva o piso.
- `realtime/event-router.test.ts`: evento inválido descartado; evento de outro usuário descartado; evento de epoch anterior descartado; duplicata não chama handler duas vezes; evento antigo após um novo não regride.
- `realtime/socket-client.test.ts` (MSW node com `ws.link` + binding, Node com WebSocket global): conecta com `token` na query; `resetSession` remove listeners (contagem de `listeners()` = 0) e cria nova conexão; queda do servidor → `reconnecting` → `connected` dispara `onReconnect` uma vez.
- `facades/cart/cart.events.test.ts`: `nft.updated` de NFT no carrinho invalida carrinho e cotação e marca `isStale`; NFT fora do carrinho não invalida.
- `facades/catalog/catalog.events.test.ts`: patch de preço em todas as páginas em cache que contêm o NFT, sem refetch.

## Testes E2E

`specs/09-tempo-real-checkout.spec.ts` (§9.9, junto com SPEC-17): ver SPEC-17.

`specs/10-eventos.spec.ts` (§9.10, parte NFT):

1. Detalhe aberto + `mocks.updateNft(price)` → preço atualizado e anunciado.
2. `mocks.replayLastEvent()` (duplicata) → nenhum novo anúncio, nenhum refetch extra (contador de requisições pelo `mocks.state().requestLog`).
3. `mocks.emitStaleEvent(id)` (versão antiga) → preço não regride.
4. `mocks.dropSocket()` → banner offline; alteração de preço feita **durante** a queda (sem evento) aparece após reconectar via reconciliação REST.
5. Logout de ana e login de bruno → evento de pedido de ana não afeta bruno (com SPEC-18).

## Critérios de aceite

- [ ] Todos os eventos passam pelo `socket.io-client` e pelo servidor do MSW.
- [ ] Duplicatas e eventos antigos não regridem estado nem reaplicam efeitos.
- [ ] Reconexão reconcilia com REST.
- [ ] Listeners e conexões liberados no logout/troca de usuário (testado).

## Notas de implementação (29/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Carregamento do cliente | `socket.io-client` é importado sob demanda (`import()`) na primeira conexão | Importado no topo, ele guardava o `WebSocket` nativo antes de o MSW interceptar e o navegador tentava resolver `realtime.kurio.mock` de verdade (`ERR_NAME_NOT_RESOLVED`, achado no E2E) |
| Reconexão | `reconnectionDelay` 500 ms, máximo 5 s, `randomizationFactor: 0`, `forceNew: true` | Tempo previsível nos testes; cada sessão tem a própria conexão |
| Ordem do descarte | epoch → contrato (zod) → público → duplicata → versão antiga (o id também entra no dedupe) → assinantes | Evento da sessão anterior nem chega a ser validado; evento antigo repetido não é reavaliado |
| Contagem de listeners | O cliente conta os listeners que registrou (`listenerCount()`) | O `Socket` do `socket.io-client` não expõe `eventNames()` |
| Versão do REST | `observeRestVersions` assina o cache do React Query (sucesso de detalhe, lista e destaque) em vez de cada facade chamar `observe` | Um ponto só, sem espalhar o guard pelas facades |
| Cotação desatualizada | Marca `['cart', scope, 'quote-stale']` com o horário do evento; `isStale` = dados provisórios **ou** marca mais nova que a cotação em tela | Some sozinho quando chega a cotação recalculada; a SPEC-17 usa o mesmo `isStale` |
| Avisos | `createChangeFeed`: mesmo NFT em menos de 3 s atualiza o aviso sem novo anúncio; até 3 visíveis; avisa só quando o NFT está no carrinho ou no detalhe aberto | Sem rajada de avisos; o catálogo atualiza em silêncio |
| Liga/desliga | `VITE_ENABLE_REALTIME` (padrão `true`); os testes unitários usam `false`, e os de tempo real criam o cliente direto | Testes de tela não abrem socket à toa |
| Story `Pages/Cart` com evento | Não feita | Exigiria o `RealtimeProvider` no decorator de rotas do Storybook; o mesmo fluxo (§7) está coberto no E2E `10-eventos` |
| E2E item 5 (pedido de ana não afeta bruno) | Fica para a SPEC-18 | Depende dos pedidos; o filtro por usuário já está testado em `event-router.test.ts` |
