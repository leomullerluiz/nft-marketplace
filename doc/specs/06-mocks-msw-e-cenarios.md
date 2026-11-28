# SPEC-06 — Mocks MSW e cenários

> Depende de: 04, 05 · Desbloqueia: 07 em diante (toda tela consome a API simulada)

## Objetivo

Construir o "backend" simulado na camada de rede: banco em memória com persistência local, fixtures, handlers REST por recurso, servidor Socket.IO via `@mswjs/socket.io-binding`, cenários de rede/falha configuráveis e reproduzíveis, reset integral e uma API de controle usada por painel, Storybook e testes. Atende §6 inteiro e os eliminatórios "fluxos apenas visuais" e "eventos simulados diretamente na UI".

## Estrutura

```text
src/mocks/
  browser.ts            setupWorker + startMocks()
  node.ts               setupServer para Vitest (exporta o mesmo conjunto de handlers)
  handlers/
    index.ts            [...auth, ...nfts, ...favorites, ...cart, ...quotes, ...orders, ...profile, ...wallets, ...control, socket]
    auth.handlers.ts  nfts.handlers.ts  favorites.handlers.ts  cart.handlers.ts
    quotes.handlers.ts  orders.handlers.ts  profile.handlers.ts  wallets.handlers.ts
    control.handlers.ts newsletter.handlers.ts
  socket/
    server.ts           ws.link(VITE_SOCKET_URL) + toSocketIo; registro de conexões por usuário
    broadcaster.ts      emit para público ou para um usuário; fila com versão
  db/
    database.ts         estado + persistência + reset
    repositories/       users, sessions, nfts, carts, favorites, quotes, orders, profiles, wallets, idempotency
    services/           pricing.ts (cotação), checkout.ts (pedido), password.ts (hash)
  fixtures/             nfts.ts, collections.ts, users.ts, coupons.ts, wallets.ts, carts.ts
  scenarios/
    registry.ts         definição de cada cenário
    runtime.ts          aplica latência, falhas, timeouts; PRNG com semente
  control/
    api.ts              API de controle (window.__kurioMocks em dev/test)
  devtools/
    mock-panel.tsx      painel flutuante (lazy, só com VITE_ENABLE_MOCK_PANEL)
  utils/                http-error.ts (monta envelope), auth.ts (resolve usuário pelo token), clock.ts
```

## 1. Banco simulado

- Estado único `MockDb` (tipado com os contratos) com repositórios que encapsulam regras: estoque por edição, versão por recurso, dono de cada carrinho/pedido.
- Persistência em `localStorage` (`kurio:mock-db:v1`), gravada com debounce de 100ms após cada mutação. Ao iniciar: se a semente/versão do schema mudou, recria a partir das fixtures.
- `reset(scenario?)` restaura **integralmente** as fixtures, limpa sessões, carrinhos, pedidos, idempotência, conexões socket e o storage da aplicação (`kurio:*`), e recarrega a página quando chamado pelo painel.
- Toda mutação que afeta algo observável em tempo real chama o `broadcaster` (ex.: mudar preço de NFT → `nft.updated` com `version + 1`). Assim REST e eventos nunca divergem (§6 último parágrafo).
- Senhas: `password.ts` usa PBKDF2 (WebCrypto, 10k iterações, salt por usuário). Fixtures guardam só o hash pré-calculado. Nunca há senha em claro no banco nem no storage.
- Relógio: `clock.now()` usa `Date.now()`, para que o `page.clock` do Playwright e o `vi.useFakeTimers()` controlem expiração de sessão, cotação e transição de pedidos.

## 2. Fixtures

| Fixture | Conteúdo mínimo |
| --- | --- |
| Coleções | 9 do Figma (Arte digital, Fotografia, Música, Arte 3D, Colecionáveis, Generativa, Jogos, Assinaturas, Utilidade), ordenadas A–Z na resposta |
| NFTs | 60 itens (gera 7 páginas de 9), distribuídos em 3 redes, preços de 0.02 a 12.30 ETH, ~10 com `oldPrice`, ~8 com badge RARO, ~12 `isNew`, ~12 `isTrending`. Inclui os nomes do Figma: Emerald Ape #042 (1.19 ETH), Sage Nomad #009, Neon Vessel #552 (1.99, antes 2.29), Cosmic Bloom #118, Violet Nomad #314, Ivory Baron #088, Golden Beat #207, Golden Signal #160 |
| Edições | Cada NFT com 1/1, 1/10, 1/50, ABERTA; variedade de disponibilidade, incluindo edições esgotadas (`available: 0`) |
| Usuários | `ana@kurio.dev` / `Kurio@2026` (com carteiras principal e secundária, 2 favoritos) e `bruno@kurio.dev` / `Kurio@2026` (sem carteiras, carrinho com 1 item) |
| Cupons | `KURIO10` (10%, válido), `GENESIS5` (0.05 ETH fixo, válido), `EXPIRADO` (expirado) — qualquer outro é inválido |
| Taxa de rede | Ethereum 0.016 ETH, Polygon 0.002 ETH, Solana 0.001 ETH por pedido |
| Conteúdo editorial | Não é mock: textos de hero, promos e blog ficam em `src/content/` |

Fixtures são geradas por código determinístico (PRNG com semente `VITE_MOCK_SEED`), não à mão, e validadas pelos schemas (teste da SPEC-04).

## 3. Handlers REST

Base `VITE_API_BASE_URL` (`/api`). Contratos detalhados na SPEC-04; aqui o resumo:

| Método e rota | Regras principais |
| --- | --- |
| `POST /auth/register` | valida schema; 409 `EMAIL_TAKEN`/`USERNAME_TAKEN`; cria sessão |
| `POST /auth/login` | 401 `INVALID_CREDENTIALS`; retorna `{ user, session: { token, expiresAt } }` (TTL 30 min, configurável) |
| `GET /auth/session` | 401 `SESSION_EXPIRED` se vencida/revogada |
| `POST /auth/logout` | revoga sessão; desconecta sockets daquele token |
| `GET /nfts` | busca (nome, coleção, criador), filtros combináveis, `tab`, `sort`, paginação, `exclude`; `facets` |
| `GET /nfts/featured` | NFT em destaque e slides do hero |
| `GET /nfts/:id` | 404 `NFT_NOT_FOUND` |
| `GET/PUT/DELETE /me/favorites[/:nftId]` | autenticado; PUT/DELETE idempotentes |
| `GET /cart`, `POST /cart/items`, `PATCH/DELETE /cart/items/:id` | dono por token ou `X-Cart-Token`; 409 `AVAILABILITY_CONFLICT`; incrementa `version` |
| `PUT/DELETE /cart/coupon` | 422 `COUPON_INVALID` / `COUPON_EXPIRED` |
| `POST /cart/merge` | ao autenticar: soma itens do visitante ao do usuário respeitando estoque |
| `POST /quotes` | cotação do carrinho atual para uma rede; `issues` com preço alterado, estoque, cupom expirado; `expiresAt` +2 min |
| `POST /orders` | exige `Idempotency-Key`; ver SPEC-18 |
| `GET /orders/:id`, `GET /orders?status=pending` | 403 `FORBIDDEN` se de outro usuário |
| `GET/PATCH /me/profile`, `PUT/DELETE /me/avatar`, `POST /me/password` | ver SPEC-14 |
| `GET /me/wallets`, `PUT /me/wallets/:slot`, `DELETE /me/wallets/secondary`, `POST /me/wallets/:id/connect`, `DELETE /me/wallets/:id/connection` | ver SPEC-15/17 |
| `POST /newsletter` | 202; 422 para e-mail inválido |
| `* /api/*` não mapeado | 404 `ROUTE_NOT_FOUND` |

Handlers não têm lógica de negócio solta: chamam repositórios/serviços de `db/`, o que permite testar a regra sem HTTP.

## 4. Socket.IO simulado

```ts
// socket/server.ts
const realtime = ws.link(env.VITE_SOCKET_URL);
export const socketHandler = realtime.addEventListener('connection', ({ client }) => {
  const io = toSocketIo(client);
  const token = new URL(client.url).searchParams.get('token');   // cliente envia via `query`
  const user = sessions.resolve(token);                           // null = visitante
  registry.add({ io, client, userId: user?.id ?? null, token });
  if (scenario.socket.refuseConnections) client.close(4001, 'unavailable');
  client.addEventListener('close', () => registry.remove(client));
});
```

- `broadcaster.publish(event)`: `audience.public` → todas as conexões; `audience.user` → só conexões cujo `userId` coincide.
- Funções de controle: `dropAll()` (simula queda; o cliente reconecta sozinho), `setOffline(true)` (recusa novas conexões), `emitRaw(event)` (para duplicatas e eventos antigos).
- O cliente precisa usar `transports: ['websocket']` (a interceptação do MSW é de WebSocket; long-polling não é suportado pelo binding).

### Limitações a documentar (ARCHITECTURE.md)

- A interceptação de WebSocket do MSW roda na thread principal da página, não no Service Worker: cada aba tem seu próprio "servidor" e eventos não cruzam abas.
- Não há rede real: latência e quedas são simuladas pelo runtime de cenários.
- O handshake é simplificado (token via query string); `auth` do Socket.IO não é lido pelo binding.
- Recuperação de estado do Socket.IO (`connectionStateRecovery`) não existe; o cliente reconcilia via REST (SPEC-16).

## 5. Cenários

`scenarios/registry.ts` define cada cenário como dados:

```ts
type Scenario = {
  name: string;
  description: string;
  latency: { mode: 'none' | 'fixed' | 'variable'; minMs: number; maxMs: number };
  rules: Array<{
    match: { method?: string; path: string | RegExp };
    effect:
      | { type: 'error'; status: number; code: ErrorCode; times?: number }     // times: falha N vezes e depois normaliza
      | { type: 'network-error'; times?: number }
      | { type: 'delay'; ms: number | 'sequence'; sequence?: number[] }        // sequence: respostas fora de ordem
      | { type: 'timeout-after-commit' }                                         // processa e não responde a tempo
      | { type: 'empty' };
  }>;
  hooks?: { onStart?(db: MockDb): void };   // ex.: expirar sessão, mudar preço após X ms
  socket?: { refuseConnections?: boolean };
  payment?: { outcome: 'confirmed' | 'rejected'; afterMs: number; reason?: string };
};
```

| Cenário | Uso |
| --- | --- |
| `default` | sucesso, latência variável 150–400ms (semente fixa), pagamento confirmado em 3s |
| `empty` | catálogo sem resultados |
| `slow` | latência 2–4s (skeletons) |
| `out-of-order` | `GET /nfts` com atrasos decrescentes (1ª requisição responde por último) |
| `offline` | `network-error` em tudo + socket recusando conexão |
| `server-error` | 500 em `GET /nfts` e `GET /nfts/:id` |
| `flaky` | 503 nas 2 primeiras chamadas de cada rota, depois sucesso (testa retry/recuperação) |
| `session-expired` | sessão expira 10s após login (ou imediatamente via controle) |
| `forbidden` | `GET /orders/:id` retorna 403 |
| `signup-conflict` | e-mail `novo@kurio.dev` já cadastrado |
| `favorites-fail` | `PUT/DELETE /me/favorites` retornam 500 |
| `price-change-checkout` | ao criar cotação de checkout, preço de um item do carrinho sobe 10% e emite `nft.updated` |
| `sold-out-checkout` | edição de um item do carrinho esgota ao revisar o pedido |
| `order-timeout` | `POST /orders` com `timeout-after-commit` na 1ª tentativa |
| `payment-rejected` | pedido vira `rejected` ("Saldo insuficiente na carteira") |
| `payment-slow` | pedido fica `pending` 20s (permite derrubar o socket e recarregar) |
| `wallet-refused` | `POST /me/wallets/:id/connect` retorna 409 `WALLET_REJECTED` |

Seleção (ordem de precedência): `window.__kurioMocks.setScenario()` → query `?__scenario=nome` (lida no bootstrap e removida da URL) → `localStorage kurio:mock-scenario` → `VITE_MOCK_SCENARIO`. Cenários podem ser combinados (`?__scenario=slow,favorites-fail`).

Determinismo: latência variável usa PRNG `mulberry32(seed)`; com `VITE_MOCK_LATENCY=fixed` (testes) todo request leva 50ms.

## 6. API de controle

Exposta em `window.__kurioMocks` apenas quando `VITE_ENABLE_MOCKS=true` e também via `POST /api/__mocks/*` (handlers de controle) para o painel:

```ts
interface KurioMocks {
  reset(scenario?: string): Promise<void>;
  setScenario(name: string | string[]): void;
  getState(): MockDbSnapshot & { requestLog: Array<{ method: string; path: string; status: number; at: number }> }; // leitura para asserções
  nft: { update(id: string, patch: { price?: EthString; editions?: { id: string; available: number }[] }): void };
  orders: { resolve(orderId: string, outcome: 'confirmed' | 'rejected'): void };
  session: { expire(userId?: string): void };
  socket: { drop(): void; setOffline(v: boolean): void; replayLast(type?: string): void; emitStale(resourceId: string): void };
  ready: Promise<void>;
}
```

Todas as ações alteram o banco simulado e/ou emitem pelo servidor socket do MSW; nenhuma toca o cache do React Query nem estado de componente.

## 7. Painel de cenários (`devtools/mock-panel.tsx`)

Botão flutuante "Mocks" (canto inferior esquerdo, acima da nav mobile), carregado com `lazy()` só se `VITE_ENABLE_MOCK_PANEL`. Permite: escolher cenários, resetar, alterar preço/estoque de um NFT do carrinho, derrubar/religar socket, reenviar último evento, emitir evento antigo, resolver pedido pendente, expirar sessão. Acessível por teclado; documentado no README.

## 8. Ativação

- `startMocks()` em `browser.ts`: `worker.start({ onUnhandledRequest: 'bypass', serviceWorker: { url: '/mockServiceWorker.js' } })`, carrega o banco, aplica cenário, resolve `ready`. Se existir `localStorage['kurio:mock-reset-on-boot']` (gravado pelos testes E2E), faz `reset` antes de carregar e remove a flag.
- `public/mockServiceWorker.js` versionado (`npm run msw:init`).
- Disponível no build de demonstração (`build:demo`) e no deploy.

## Testes unitários

Com `msw/node` (`src/test/msw-server.ts` registra `handlers` reais; `beforeEach(() => mocks.reset('default'))`):

- `db/services/pricing.test.ts`: subtotal, desconto `KURIO10`/`GENESIS5`, cupom expirado zera desconto e gera issue, taxa por rede, total = subtotal − desconto + taxa; valores conferidos com `lib/eth`.
- `db/repositories/carts.test.ts`: adicionar acima do estoque → `AVAILABILITY_CONFLICT`; mesma edição soma quantidade; `merge` de visitante respeita estoque e não duplica linhas; `version` incrementa a cada mutação.
- `db/repositories/idempotency.test.ts`: mesma chave + mesmo payload → mesmo pedido; mesma chave + payload diferente → `IDEMPOTENCY_CONFLICT`.
- `db/database.test.ts`: persistência e `reset` restauram exatamente o snapshot inicial (comparação profunda).
- `db/services/password.test.ts`: hash ≠ senha, verificação correta/incorreta, nada em claro no snapshot serializado.
- `scenarios/runtime.test.ts`: mesma semente → mesma sequência de latências; `times: 2` falha duas vezes e depois passa; `sequence` gera respostas fora de ordem; combinação de cenários.
- `handlers/*.test.ts`: um teste por rota para sucesso e para cada erro da tabela (status + `code`), via Axios real (`services/api`), garantindo que cliente e mock concordam.
- `socket/broadcaster.test.ts`: evento `audience.user` só chega à conexão daquele usuário; `logout` fecha conexões do token.
- `fixtures.test.ts`: 60 NFTs, 2 usuários, todas as coleções com contagem > 0, schemas válidos.

## Notas de implementação (28/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Heartbeat do Socket.IO | O servidor envia o pacote `ping` (`2`) a cada 20s | O binding faz o handshake mas não envia ping: o cliente caía por "ping timeout" a cada ~30s (há teste que falha sem o heartbeat) |
| Recusa de conexão (`offline`) | Dispara `error` e depois `close` no socket do cliente | Só `close` deixava o cliente travado no handshake, sem `connect_error` nem reconexão |
| `timeout-after-commit` | Grava o pedido e nunca responde (`delay('infinite')`) | Sem timer preso; o cliente estoura o timeout e a retentativa com a mesma chave recupera o pedido |
| Gatilho dos cenários de checkout | Campo opcional `purpose: 'review'` em `POST /quotes` (contrato) | Disparo determinístico na cotação da revisão (SPEC-17), em vez de "a N-ésima cotação" |
| Hash da cotação | Preço, quantidade, cupom, taxa, total e problemas; **não** o estoque restante | Outra compra que não esgota a edição não deve exigir reconfirmação |
| Cotações guardadas | Últimas 10 por dono | A cotação revisada continua válida se o carrinho for cotado de novo em segundo plano |
| Pedidos | Estoque reservado na criação e devolvido na recusa; pagamento numa agenda (`resolveAt`) reprocessada ao iniciar | Recuperação após refresh com a página fechada durante o pagamento |
| Carteira no pedido | Exige conexão ativa na rede do pedido (`WALLET_DISCONNECTED`) | Simulação de conexão/desconexão da SPEC-17 |
| Senhas | PBKDF2 (WebCrypto, 10k) com salt + hash pré-calculados nas fixtures | Nenhuma senha em claro no código, no banco ou no storage |
| Arte das NFTs | SVG gerado por semente (data URI) | Placeholder até exportar os assets do Figma (SPEC-02); documentar no ARCHITECTURE.md |
| Ids | Sequenciais (`order-0001`, `KUR-000001`, `quote-12`) | Determinismo nos testes e nas baselines visuais |
| Controle | `window.__kurioMocks` + `/api/__mocks/*` (`state`, `reset`, `scenario`, `nfts/:id`, `orders/:id/resolve`, `sessions/expire`, `socket/:action`) e `orders.processDue()` | Mesma API para painel, Playwright e ferramentas externas |
| Painel | Raiz React própria (`#kurio-mock-panel`), carregada sob demanda; ESLint permite só primitivos `components/ui` | Fica fora do app e não toca estado da aplicação |
| Storybook | O loader de cenário passa a **ativar** o cenário (antes só gravava a escolha) | Uma story herdava o cenário da anterior |
| Testes em Node | `socket.io-client` real contra o servidor simulado usando o transporte de navegador do `engine.io-client` (importado depois do MSW) | Em Node o cliente usaria o pacote `ws`, que o MSW não intercepta; `engine.io-client` virou dependência de dev explícita |
| `services.test.ts` | Reduzido a transporte; comportamento dos endpoints testado contra os handlers reais | Respostas de negócio só em `src/mocks` (exceção registrada na SPEC-00 §5) |

## Critérios de aceite

- [ ] Nenhuma resposta fictícia fora de `src/mocks`.
- [ ] Refresh mantém estado; reset volta a um cenário conhecido idêntico.
- [ ] Cada cenário da tabela reproduzível por URL, painel e `window.__kurioMocks`.
- [ ] Mudar preço via controle altera `GET /nfts/:id` **e** emite `nft.updated` com versão nova.
- [ ] Testes unitários de `db`, `scenarios` e handlers com cobertura ≥ 85%.
