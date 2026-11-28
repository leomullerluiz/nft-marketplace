# SPEC-05 — Camada HTTP e padrão Facade

> Depende de: 04 · Desbloqueia: 06 e todas as features

## Objetivo

Formalizar o padrão do projeto (React Query + objeto `api` por recurso) em uma arquitetura de facades: a UI pede estado de view e comandos; a facade decide cache, invalidação, otimismo e reação a eventos; o service fala HTTP via Axios. Atende §4 (Router/Query/Axios, contratos tipados, estados, invalidação, cancelamento, isolamento por usuário, recuperação sem duplicar).

## 1. Cliente HTTP (`src/services/http/`)

```text
services/http/
  client.ts          instância axios
  errors.ts          AppError + normalizeError()
  interceptors.ts    auth, cart token, request id, normalização, sessão expirada
  session-bridge.ts  ponte sem React para ler token e notificar expiração
```

```ts
export const http = axios.create({
  baseURL: env.VITE_API_BASE_URL,
  timeout: env.VITE_HTTP_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});
```

Interceptors de request:

- `Authorization: Bearer <token>` se houver sessão (lido de `sessionBridge.getToken()`).
- `X-Cart-Token: <uuid>` sempre (identifica o carrinho de visitante; ver SPEC-13).
- `X-Request-Id: <uuid>` para rastrear nos logs do mock e no painel.

Interceptors de response (erro):

- Converte qualquer falha em `AppError` (`normalizeError`):

```ts
export class AppError extends Error {
  constructor(
    public code: ErrorCode,            // de contracts/errors.ts + NETWORK_ERROR | TIMEOUT | ABORTED
    message: string,
    public status: number | null,
    public fieldErrors: Record<string, string[]> = {},
    public details: Record<string, unknown> = {},
    public retryable: boolean = false,
    public requestId?: string,
  ) { super(message); }
  isAuth()  { return this.code === 'SESSION_EXPIRED' || this.code === 'UNAUTHENTICATED'; }
}
```

| Origem | `code` | `retryable` |
| --- | --- | --- |
| Resposta com envelope `error` | o do servidor | o do servidor |
| `ECONNABORTED` / timeout | `TIMEOUT` | `true` |
| Sem resposta (offline) | `NETWORK_ERROR` | `true` |
| `CanceledError` | `ABORTED` | `false` (nunca exibido) |
| 5xx sem envelope | `INTERNAL_ERROR` | `true` |

- Em `401 SESSION_EXPIRED` em rota privada, chama `sessionBridge.onExpired(currentHref)`; a SPEC-09 trata (limpa cache, preserva contexto, abre login).
- **Sem retry no interceptor.** Retentativa é decisão do React Query (queries) ou da facade (pedido idempotente). Evita duplicar operações.

## 2. Services (`src/services/api/`)

Um arquivo por recurso, mantendo o agregador `api` que o projeto já usa:

```ts
// services/api/nfts.service.ts
export const nftsService = {
  list: (q: CatalogQuery, signal?: AbortSignal) =>
    http.get('/nfts', { params: serializeCatalogQuery(q), signal }).then((r) => CatalogPageSchema.parse(r.data)),
  getById: (id: string, signal?: AbortSignal) =>
    http.get(`/nfts/${encodeURIComponent(id)}`, { signal }).then((r) => NftDetailSchema.parse(r.data)),
};

// services/api.ts
export const api = {
  auth: authService, nfts: nftsService, favorites: favoritesService, cart: cartService,
  quotes: quotesService, orders: ordersService, profile: profileService, wallets: walletsService,
};
```

Regras:

- Toda função recebe `signal?` e repassa ao Axios (cancelamento de respostas obsoletas).
- Toda resposta passa por `Schema.parse`. Falha de parse vira `AppError('CONTRACT_MISMATCH')` e é logada (bug, não erro de usuário).
- Services não conhecem React, cache nem toasts.

## 3. QueryClient (`src/app/query-client.ts`)

```ts
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: true,
        retry: (count, err) => err instanceof AppError && err.retryable && count < 2,
        retryDelay: (n) => Math.min(1000 * 2 ** n, 8000),
      },
      mutations: { retry: false },
    },
    queryCache: new QueryCache({ onError: reportBackgroundError }),   // toast só se já havia dado em tela
  });
}
```

### Política por domínio (documentar no ARCHITECTURE.md)

| Domínio | Query key | `staleTime` | Observação |
| --- | --- | --- | --- |
| Catálogo | `['public','nfts','list', query]` | 30s | `placeholderData: keepPreviousData`; patch por `nft.updated` |
| Detalhe | `['public','nfts','detail', id]` | 30s | 404 não faz retry |
| Sessão | `['session']` | `Infinity` | Atualizada por login/logout |
| Favoritos | `['private', userId, 'favorites']` | 60s | Otimista |
| Carrinho | `['cart', scope]` | 0 | `scope = user:<id> \| guest:<token>` |
| Cotação | `['cart', scope, 'quote', cartVersion, network]` | 0 | `gcTime` 30s; invalidada por eventos |
| Pedido | `['private', userId, 'orders', id]` | 0 | `refetchInterval` 5s enquanto `pending` |
| Perfil | `['private', userId, 'profile']` | 5min | |
| Carteiras | `['private', userId, 'wallets']` | 5min | |

**Isolamento por usuário**: todo dado privado fica sob `['private', userId, …]`. Logout/troca de usuário remove `['private']` e `['cart']` inteiros (SPEC-09). Parâmetros de consulta sempre entram na key (isolamento por parâmetros).

## 4. Padrão Facade (`src/facades/<domínio>/`)

```text
facades/catalog/
  catalog.keys.ts        fábrica de query keys
  catalog.queries.ts     queryOptions(...) — usados por facade e por loaders de rota
  catalog.mutations.ts   (quando houver) hooks de mutation com invalidação/otimismo
  catalog.events.ts      (quando houver) reação a eventos de tempo real
  use-catalog-facade.ts  API pública para a UI
  index.ts               exporta somente a facade e os tipos de view
```

### Contrato de uma facade

```ts
export type ViewState = 'loading' | 'empty' | 'error' | 'success';

export interface Facade<TData> {
  data: TData | undefined;
  view: ViewState;
  isRefreshing: boolean;        // atualização em segundo plano (§4)
  error: AppError | null;
  retry: () => void;
}
```

Helper `toViewState(query, isEmpty?)` centraliza a regra:

- `pending` sem dado → `loading`
- erro sem dado → `error`; erro com dado anterior → `success` + `error` preenchido (mostra aviso não bloqueante)
- dado e `isEmpty(data)` → `empty`
- senão → `success`

Comandos (mutations) são expostos como funções assíncronas com estado nomeado:

```ts
interface CartFacade extends Facade<Cart> {
  addItem(input: AddCartItemInput): Promise<Cart>;
  updateQuantity(itemId: string, quantity: number): Promise<Cart>;
  removeItem(itemId: string): Promise<Cart>;
  pending: { add: boolean; update: Record<string, boolean>; remove: Record<string, boolean> };
}
```

### Regras

1. Componentes de apresentação nunca recebem uma facade; recebem dados e callbacks (Storybook sem mocks).
2. Uma página pode usar várias facades; facades podem compor outras (ex.: `useCheckoutFacade` usa `useCartFacade`, `useQuoteFacade`, `useWalletsFacade`).
3. Invalidação após mutation fica na facade, nunca na página.
4. Feedback acessível (toast + `aria-live`) é disparado pela facade via `notify()` (`src/lib/notify.ts`, que chama `sonner` e o `LiveRegion`).
5. Loaders de rota usam `queryClient.ensureQueryData(xxxQueries.foo())` dos mesmos `*.queries.ts`, para não duplicar keys.

### Lint de fronteiras (`eslint.config.js`)

```js
{
  files: ['src/components/**', 'src/pages/**'],
  rules: { 'no-restricted-imports': ['error', { patterns: [
    { group: ['axios', '@/services/*', '@/mocks/*'], message: 'UI usa facades.' },
    { group: ['@tanstack/react-query'], message: 'React Query só dentro de facades.' },
  ] }] },
},
{ files: ['src/components/**'], rules: { 'no-restricted-imports': ['error', { patterns: ['@/facades/*'] }] } },
{ files: ['src/facades/**', 'src/services/**'], rules: { 'no-restricted-imports': ['error', { patterns: ['@/components/*', '@/pages/*', '@/mocks/*'] }] } },
```

## 5. Respostas fora de ordem

- Keys incluem todos os parâmetros, então uma resposta antiga nunca grava na key nova.
- `queryFn` repassa `signal`; ao trocar a key, o React Query cancela a anterior e o Axios aborta a requisição.
- `keepPreviousData` mantém a grade anterior visível durante a troca (sem flash de skeleton), com `isRefreshing` sinalizando.

## 6. Helpers de teste (`src/test/`)

```text
src/test/
  setup.ts                 (SPEC-01)
  query-client.ts          createTestQueryClient(): retry false, gcTime Infinity, sem logs
  render.tsx               renderWithProviders(ui, { route?, session?, queryClient? })
  render-hook.tsx          renderHookWithProviders(hook, opts)
  msw-server.ts            (SPEC-06) setupServer(...handlers) para Node
```

`renderWithProviders` monta QueryClient de teste, router em memória (mesmo decorator conceitual do Storybook) e, se `session` for passado, injeta o token no `sessionBridge`.

## Testes unitários

`services/http/errors.test.ts`:

- `normalizeError` para: envelope 409 com `details`; 422 com `fieldErrors`; timeout do Axios → `TIMEOUT` retryable; erro de rede → `NETWORK_ERROR`; `CanceledError` → `ABORTED`; 500 sem corpo → `INTERNAL_ERROR` retryable.

`services/http/interceptors.test.ts` (com `msw/node`, handlers de teste que ecoam headers):

- Envia `Authorization` só com sessão; sempre envia `X-Cart-Token` e `X-Request-Id`.
- 401 `SESSION_EXPIRED` chama `sessionBridge.onExpired` exatamente uma vez mesmo com 3 requisições simultâneas.
- Nenhum retry automático em 503 (handler conta chamadas = 1).

`services/api/*.test.ts`:

- Cada service serializa parâmetros corretamente (ex.: `collections: ['arte-digital','musica']` → `collections=arte-digital,musica`) e faz `parse` da resposta.
- Resposta fora do contrato → `CONTRACT_MISMATCH`.
- `signal` abortado rejeita com `ABORTED`.

`facades/shared/view-state.test.ts`:

- Todas as combinações de `toViewState` (tabela acima).

`app/query-client.test.ts`:

- `retry` só para `AppError.retryable` e no máximo 2 vezes; 404 e 422 não retentam.

## Notas de implementação (28/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Headers padrão | Só `Accept: application/json` (não `Content-Type`) | Com `Content-Type: application/json` fixo, o Axios 1.x converte `FormData` em JSON: o upload de avatar quebraria. O Axios já põe JSON em corpos de objeto |
| `AppError` | Construtor com objeto (`new AppError({ code, ... })`), mensagens padrão em pt-BR por código, `isAuth()`, `is(...)`, `isAbort()`; mantém `cause` | Mais legível que 7 parâmetros posicionais |
| Erro sem envelope | Código inferido pelo status (400, 401, 403, 404, 408, 422, 429, 503; resto `INTERNAL_ERROR`) | Proxy/servidor fora do contrato ainda gera erro coerente |
| Expiração de sessão | `SESSION_EXPIRED`, ou `UNAUTHENTICATED` quando havia token; aviso único por token (`sessionBridge.notifyExpired`) | N requisições paralelas → 1 aviso; novo login reabilita |
| `sessionBridge` | `configureSessionBridge({ getToken, getCartToken, onExpired })`; padrão: sem token e `X-Cart-Token` em `localStorage['kurio:cart-token']` | A SPEC-09 só pluga o provedor de sessão |
| Services | Todos os recursos já implementados (auth, nfts, favorites, cart, quotes, orders, profile, wallets, newsletter, health) | Contratos já existiam; cada service é fino |
| `orders.create` | Devolve `{ order, replayed }` a partir do header `Idempotent-Replayed` | A SPEC-18 distingue pedido novo de recuperado |
| `serializeCatalogQuery` | Listas em CSV **ordenado**; vazios omitidos | Mesma consulta gera sempre a mesma URL |
| QueryClient | `shouldRetryQuery` / `queryRetryDelay` exportados; `Register.defaultError = AppError`; `queryMeta.silent` | Política testável; `error` das queries já tipado como `AppError` |
| Erro em segundo plano | Toast só se a query já tinha dados; ignora `ABORTED`, sessão e `meta.silent` | Na primeira carga, a tela mostra o `ErrorState` |
| `notify` | `success/error/info/warning` = toast (o sonner já é `aria-live`); `announce` = só `LiveRegion` | Chamar os dois duplicaria a leitura no leitor de tela |
| Facades base | `facades/shared`: `toViewState`, `toFacadeState`, `Facade<T>`, `rootKeys`, `cartScope` | Regra única de estado de view e raízes de keys para a limpeza da SPEC-09 |
| Lint extra | `fetch`/`XMLHttpRequest` proibidos no app (exceto mocks/testes); `axios` proibido em facades | "Nenhum `fetch` direto" vira regra automática |
| MSW em testes | Servidor global em `src/test/setup.ts` (`onUnhandledRequest: 'error'`) com os handlers do app; `apiUrl()` para handlers de teste | Base para a SPEC-06; requisição sem handler falha o teste |
| Limitações do ambiente de teste | (1) O interceptador de XHR do MSW em Node não aplica `timeout`: o teste de timeout usa o adaptador `fetch` do Axios. (2) `File` do jsdom → `FormData` do Node perde nome e bytes: o teste de avatar verifica campo e tipo | No navegador ambos funcionam; o upload real fica no E2E da SPEC-14 |
| Helpers | `createTestProviders`, `renderWithProviders`, `renderHookWithProviders` (async: o router carrega antes do render) | Conteúdo aparece no primeiro render, sem `waitFor` extra |

## Critérios de aceite

- [ ] Nenhum `fetch` direto; todo HTTP passa por `http` (Axios).
- [ ] Lint de fronteiras ativo e passando.
- [ ] `toViewState`, `AppError`, `createQueryClient` e helpers de teste prontos e testados.
- [ ] Tabela de política de cache copiada para o ARCHITECTURE.md (SPEC-22).
