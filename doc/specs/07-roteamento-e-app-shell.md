# SPEC-07 — Roteamento e app shell

> Depende de: 02, 05, 06 · Desbloqueia: 08 e todas as telas

## Objetivo

Montar o TanStack Router com todas as rotas previstas (ainda com páginas placeholder), os layouts desktop/mobile, a navegação entre telas, 404, proteção de rotas privadas (contrato; implementação na SPEC-09) e o primeiro deploy. Atende §4 ("tratamento de rotas inexistentes e acesso direto a qualquer tela") e a pedido de navegação entre telas.

## Mapa de rotas

| Rota (arquivo em `src/routes/`) | Tela | Acesso | Search params (zod) |
| --- | --- | --- | --- |
| `__root.tsx` | Shell | público | `auth?: 'entrar' \| 'cadastro'`, `redirect?: string` |
| `index.tsx` → `/` | Início | público | `busca`, `colecoes[]`, `redes[]`, `min`, `max`, `aba`, `ordem`, `pagina` (SPEC-10) |
| `nft.$nftId.tsx` → `/nft/:nftId` | Detalhe | público | `edicao?` |
| `carrinho.tsx` → `/carrinho` | Carrinho | público | — |
| `entrar.tsx` → `/entrar` | Login | só deslogado | `redirect?`, `motivo?: 'sessao-expirada'` |
| `cadastro.tsx` → `/cadastro` | Cadastro | só deslogado | `redirect?` |
| `_auth.tsx` | layout pathless que protege filhos | — | — |
| `_auth/checkout.pagamento.tsx` → `/checkout/pagamento` | Pagamento | privado | — |
| `_auth/pedidos.$orderId.tsx` → `/pedidos/:orderId` | Estado do pedido / Confirmação | privado | — |
| `_auth/_conta.tsx` | layout de conta (AccountSidebar) | privado | — |
| `_auth/_conta/perfil.tsx` → `/perfil` | Perfil | privado | — |
| `_auth/_conta/carteiras.tsx` → `/carteiras` | Carteiras | privado | — |
| `_auth/_conta/favoritos.tsx` → `/favoritos` | Lista de interesse | privado | — |
| `$.tsx` (splat) / `notFoundComponent` | 404 | público | — |

Rotas `/nft/:id` inexistente e `/pedidos/:id` inexistente usam `notFound()` lançado no loader e renderizam o `notFoundComponent` da rota (mensagem específica: "NFT não encontrado").

### Router

```ts
// src/app/router.tsx
export const router = createRouter({
  routeTree,
  context: { queryClient, session: undefined! },     // session injetada pelo provider (SPEC-09)
  defaultPreload: 'intent',                           // prefetch em hover/foco dos links
  defaultPreloadStaleTime: 0,                         // React Query decide a validade
  scrollRestoration: true,
  defaultNotFoundComponent: NotFoundPage,
  defaultErrorComponent: RouteErrorPage,              // erro inesperado com "Tentar novamente" (router.invalidate)
  defaultPendingComponent: undefined,                 // páginas usam skeleton próprio
});
declare module '@tanstack/react-router' { interface Register { router: typeof router } }
```

### Contrato de proteção (`_auth.tsx`)

```ts
beforeLoad: ({ context, location }) => {
  if (context.session.status !== 'authenticated') {
    throw redirect({ to: '/entrar', search: { redirect: location.href } });
  }
}
```

A SPEC-09 fornece `context.session`. Nesta spec, um stub sempre deslogado basta para validar o redirecionamento.

### Títulos e SEO

Cada rota define `head` (título e description): "Emerald Ape #042 — Kurio", "Carrinho — Kurio", etc. Componente `<HeadContent />` no root. Rotas privadas recebem `<meta name="robots" content="noindex">`.

### Foco em troca de rota

Após navegação (não em mudança só de search params), mover foco para o `<h1>` da página (`tabIndex={-1}`) e anunciar o título no `LiveRegion`. Skip link "Pular para o conteúdo" no topo.

## Layouts (`src/components/layout/`)

| Componente | Desktop / tablet (`md+`) | Mobile (base) |
| --- | --- | --- |
| `SiteHeader` | Wordmark KURIO (link `/`); nav Início, Mercado, Criadores, Aprenda; busca; carrinho com contador; Entrar ou menu do usuário | Oculto nas telas internas; na Home vira busca + botão de filtros |
| `SiteFooter` | 3 destaques + newsletter; faixa da marca; 4 colunas de links; redes; chips de carteiras; copyright | Colunas empilhadas (Home apenas) |
| `MobileBottomNav` | — | Início, Favoritos, botão central "Explorar" (abre busca/filtros), Carrinho com contador, Perfil |
| `MobileTopBar` | — | Voltar circular + título; ação à direita opcional |
| `AccountSidebar` | Coluna lateral em `/perfil`, `/carteiras`, `/favoritos` | Vira `Tabs`/lista horizontal rolável no topo |
| `PageContainer` | `max-w-[1200px]`, gaps da SPEC-02 | padding 24px |

Regras de navegação:

- Item ativo por rota (`activeProps` do `Link`): "Início" em `/`; "Mercado" em `/nft/*` e `/carrinho` (como no Figma); nenhum item em rotas de conta (comentário #14).
- "Criadores" e "Aprenda" estão fora do escopo: renderizar como texto `aria-disabled` com tooltip "Indisponível nesta demonstração".
- Links de footer fora do escopo (Central de ajuda, Coleções editoriais etc.) seguem a mesma regra; "Meu perfil" aponta para `/perfil`; redes sociais abrem URLs externas com `rel="noopener noreferrer"`.
- Contador do carrinho: `aria-label="Carrinho, 3 itens"`.
- Header logado (não desenhado): avatar + nome curto com `DropdownMenu` (Meu perfil, Carteiras, Favoritos, Sair).

### Composição por rota

```tsx
// __root.tsx
<SkipLink /><SiteHeader /><main id="conteudo"><Outlet /></main><SiteFooter /><MobileBottomNav />
<AuthDialogHost />   // SPEC-09: abre quando search.auth está presente
<Toaster /><LiveRegion /><MockPanel /> (lazy, só com flag)
```

Telas que no Figma não têm footer (Perfil, Carteiras) usam `staticData: { footer: false }` lido pelo root.

## Navegação entre telas (fluxo principal)

```mermaid
flowchart LR
  home["/ Início"] -- card / Comprar --> detail["/nft/:id"]
  home -- header carrinho --> cart["/carrinho"]
  detail -- Adicionar ao carrinho --> cart
  cart -- Conectar e finalizar --> guard{logado?}
  guard -- não --> login["/entrar?redirect=/checkout/pagamento"] --> pay
  guard -- sim --> pay["/checkout/pagamento"]
  pay -- Confirmar compra --> order["/pedidos/:id"]
  order -- confirmado: Continuar explorando --> home
  order -- recusado: Tentar novamente --> pay
  header["Header: Entrar"] -. "?auth=entrar" .-> anywhere["qualquer tela + AuthDialog"]
  menu["Menu do usuário"] --> profile["/perfil"] & wallets["/carteiras"] & favs["/favoritos"]
  wallets -- carteiras salvas --> pay
```

Todas as telas devem abrir corretamente por acesso direto e refresh (testado na SPEC-08 e no deploy).

## Páginas placeholder

Criar `src/pages/<tela>/<tela>-page.tsx` com `<h1>` e um texto "Em construção" para cada rota, substituídos nas specs 09–18. `NotFoundPage` já definitiva: título "Página não encontrada", texto, botão "Voltar ao início" e link "Ir para o carrinho".

## Primeiro deploy

Publicar já nesta spec na Vercel (detalhes na SPEC-22) com `build:demo`, `vercel.json` com rewrite SPA e mocks ligados, para validar cedo: Service Worker do MSW, acesso direto e refresh de rotas.

## Storybook

- `Layout/SiteHeader`: LoggedOut, LoggedIn, CartWithItems, ActiveMercado, Mobile.
- `Layout/SiteFooter`, `Layout/MobileBottomNav` (ativo por rota), `Layout/MobileTopBar`, `Layout/AccountSidebar`.
- `Pages/NotFound`.

## Testes unitários

- `routes/search-schemas.test.ts`: schemas de search de cada rota aceitam valores válidos, descartam inválidos sem quebrar (ex.: `pagina=abc` → 1) e aplicam defaults.
- `components/layout/site-header.test.tsx`: item ativo correto por rota (`/` → Início; `/nft/x` → Mercado; `/perfil` → nenhum); contador com nome acessível; itens fora do escopo com `aria-disabled`.
- `components/layout/mobile-bottom-nav.test.tsx`: ativo por rota e alvos ≥ 44px (classe).
- `app/router.test.tsx`: rota privada sem sessão redireciona para `/entrar?redirect=<href original>`; rota desconhecida renderiza 404; foco vai para o `<h1>` após navegação.

## Testes E2E (implementados após a SPEC-08)

- Acesso direto e refresh em todas as rotas públicas; rotas privadas redirecionam para login preservando `redirect`.
- `/rota-que-nao-existe` mostra 404 com link para o início.
- Navegação por teclado no header (Tab, Enter) e skip link.

## Notas de implementação (28/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Router | `createAppRouter(queryClient, { history, session })`; sessão no contexto com stub `ANONYMOUS_SESSION` | A SPEC-09 injeta a sessão real; testes e Storybook (`parameters.session`) já exercitam guards logados |
| Título e metas | `head` por rota aplicado por `useDocumentHead` (rota mais profunda vence) em vez de `<HeadContent />` | No React 18 o `<title>` renderizado fica no body e não muda a aba |
| Search params na URL | Listas em CSV (`?colecoes=arte-digital,musica`) com `parseSearchWith`/`stringifySearchWith`; padrões omitidos por `stripSearchParams` | URL legível e compartilhável; valores inválidos caem no padrão (`.catch`) |
| Flags de layout | `staticData` por rota: `nav`, `footer`, `mobileNav`, `mobileNavItem`, `accountSection`, lidos pelo `AppShell` | Cada rota declara o próprio layout; o root não conhece as telas |
| Item ativo | `/#catalogo` = seção do mercado (Mercado no header, Explorar na barra inferior); links de `/` usam `activeOptions` com hash | O `Link` marca `aria-current` sozinho; sem isso Início, Mercado e Explorar ficavam ativos juntos |
| Entrar no header | Link para `/entrar?redirect=<tela atual>` | O `AuthDialog` (`?auth=entrar`) chega na SPEC-09; o schema do root já aceita `auth` |
| Botão central mobile | "Explorar" leva a `/#catalogo` | Função não definida no Figma (#8) |
| 404 por recurso | `/nft/:id` e `/pedidos/:id` lançam `notFound()` no loader (facades `ensureNftDetail`/`ensureOrderDetail` devolvem `null` em `*_NOT_FOUND`) | Mensagens específicas; outros erros vão para `RouteErrorPage` com "Tentar novamente" |
| Redirect pós-login | `isSafeRedirect`: só caminhos internos (bloqueia `//host`, `/\\`, esquemas e caracteres de controle) | Evita redirecionamento aberto via `?redirect=` |
| Shell | `AppShell` em `src/pages/shell` (usa facades de carrinho e newsletter); `__root.tsx` só declara a rota | Rotas finas; componentes de layout seguem presentacionais |
| Placeholders | `src/pages/placeholders.tsx` com links do fluxo principal | Navegação de ponta a ponta já testável; cada spec 09–18 substitui a sua tela |
| Header mobile | Story `Layout/SiteHeader/Mobile` documenta que o header some no mobile | A busca + filtros da Início mobile entram na SPEC-10 |
| Deploy | `vercel.json` pronto (build:demo, rewrite SPA, cache de assets, `mockServiceWorker.js` sem cache); build validado com `vite preview` | A publicação depende da conta Vercel do projeto |

## Critérios de aceite

- [ ] Todas as rotas da tabela existem, com search params tipados.
- [ ] Layout desktop e mobile conforme Figma (header, footer, nav inferior).
- [ ] 404 global e 404 por recurso.
- [ ] Deploy de demonstração acessível com refresh funcionando.
