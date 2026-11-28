# SPEC-03 — Storybook

> Depende de: 02 · Desbloqueia: stories de todas as specs seguintes

## Objetivo

Documentar e testar isoladamente os componentes, com a mesma árvore do descritivo de interface (Foundations → UI → Marketplace → Layout → Pages). Componentes de apresentação rodam sem mocks; stories de página usam as facades reais com MSW (os mesmos handlers da aplicação).

## Instalação

- `storybook` + `@storybook/react-vite` (versão estável mais recente, ≥ 9).
- Addons: `@storybook/addon-a11y`, `@storybook/addon-docs`; interações/`play` (nativo a partir do 9); `msw-storybook-addon`.
- `@storybook/addon-vitest`: obrigatório. Adiciona o projeto `storybook` ao `vitest.config.ts` (modo browser com Chromium via Playwright), de modo que toda story vira um teste (render sem erro + `play` + checagem a11y). Roda com `npm run test:stories`.

## Estrutura

```text
.storybook/
  main.ts             stories: ['../src/**/*.mdx', '../src/**/*.stories.tsx'], staticDirs: ['../public']
  preview.tsx         CSS global, fontes, viewports, decorators, loader do MSW
  decorators/
    with-query-client.tsx   QueryClient novo por story (retry: false)
    with-router.tsx         router TanStack em memória envolvendo a story
    with-mock-scenario.tsx  aplica cenário/seed do MSW via parameters
src/stories/foundations/    Colors.mdx, Typography.mdx, Spacing.mdx, Icons.mdx
```

### `preview.tsx`

```tsx
import '@/index.css';
import '@/styles/fonts';
import { initialize, mswLoader } from 'msw-storybook-addon';
import { handlers } from '@/mocks/handlers';

initialize({ onUnhandledRequest: 'bypass' });

export default {
  loaders: [mswLoader],
  parameters: {
    msw: { handlers },
    layout: 'fullscreen',
    backgrounds: { disable: true },          // fundo vem do body (Ink)
    a11y: { test: 'error' },                  // violação quebra o teste
    viewport: { options: {
      mobile390:  { name: 'Mobile 390',  styles: { width: '390px',  height: '844px' } },
      mobile414:  { name: 'Mobile 414',  styles: { width: '414px',  height: '896px' } },
      tablet768:  { name: 'Tablet 768',  styles: { width: '768px',  height: '1024px' } },
      desktop1440:{ name: 'Desktop 1440',styles: { width: '1440px', height: '900px' } },
    } },
  },
  decorators: [withMockScenario, withQueryClient, withRouter],
} satisfies Preview;
```

### Decorator de router

TanStack Router não tem `MemoryRouter`. O decorator cria um router mínimo por story:

```tsx
export const withRouter: Decorator = (Story, ctx) => {
  const rootRoute = createRootRoute({ component: () => <Story /> });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: [ctx.parameters.route ?? '/'] }),
    context: { queryClient: ctx.loaded.queryClient },
  });
  return <RouterProvider router={router} />;
};
```

Stories de página (`Pages/*`) usam o `routeTree` real com `parameters.route = '/nft/emerald-ape-042'`, para exercitar loaders, search params e navegação entre telas dentro do Storybook.

## Convenções de stories

- Arquivo ao lado do componente: `nft-card.tsx` → `nft-card.stories.tsx`.
- `tags: ['autodocs']` em todos; `argTypes` para variantes.
- Dados vêm de `src/mocks/fixtures` (nunca objetos inventados dentro da story), para que story, app e teste vejam os mesmos NFTs.
- Cada componente com dados tem story `Loading` (skeleton) e, quando aplicável, `Empty` e `Error`.
- Interações relevantes viram `play` functions (ex.: abrir dialog, mudar quantidade, aplicar cupom) com `expect` do `storybook/test`.
- Stories mobile usam `globals: { viewport: { value: 'mobile390' } }`.

## Hierarquia (títulos)

```text
Foundations/   Colors, Typography, Spacing & Radius, Icons
UI/            Button, Input, Textarea, Label, Select, RadioGroup, Checkbox, Tabs, ToggleGroup,
               Slider, Pagination, Breadcrumb, Badge, Dialog, Sheet, Carousel, Card, Table,
               DropdownMenu, Avatar, Skeleton, Toast
Marketplace/
  Catalog/     NftCard, PriceTag, NftGrid, CatalogToolbar, FilterSidebar, FilterGroup, PriceRangeFilter, SearchField
  Home/        HeroBanner, FeaturedNftBanner, PromoCard, BlogCard, SectionHeader
  Product/     NftGallery, NftPurchasePanel, RatingStars, EditionSelector, QuantityStepper,
               NftMetaList, ShareLinks, NftDetailsTabs
  Checkout/    CartItemRow, OrderSummary, PromoCodeInput, WalletOption, WalletSelector,
               CollectorProfileForm, OrderReviewDialog, TransactionReceipt
  Auth/        AuthDialog, LoginForm, SignUpForm, PasswordInput, SocialLoginButtons
  Account/     AvatarUploader, WalletForm, EnsInput, PasswordChangeForm, EmptyState
  Feedback/    ErrorState, RealtimeChangeBanner, OfflineBanner
Layout/        SiteHeader, SiteFooter, MobileBottomNav, MobileTopBar, AccountSidebar
Pages/         Home, NftDetail, Cart, Checkout, OrderStatus, Login, SignUp, Profile, Wallets, NotFound
```

Cada story de `Pages/` tem as variantes `Desktop` (1440) e `Mobile` (390) e, quando fizer sentido, `SlowNetwork`, `Empty`, `ServerError` (via `parameters.mockScenario`).

## Fluxo de navegação no Storybook

A página `Pages/Overview.mdx` documenta o mapa de navegação (mermaid do descritivo de interface) com links para cada story de página. As stories de página usam o `routeTree` real; clicar em um card no `Pages/Home` navega para o detalhe dentro do canvas.

## Stories como testes unitários

- Testes de componente com Testing Library reaproveitam as stories via `composeStories` (`import * as stories from './nft-card.stories'`), evitando montar props duas vezes.
- Regra de divisão: a story `play` cobre a interação visual principal; o `*.test.tsx` cobre ramos de lógica (limites, validação, callbacks com argumentos exatos, a11y com `axe`).

## Nesta spec, entregar

1. Configuração completa acima.
2. Foundations (cores com hex, token e contraste medido; escala tipográfica; espaçamento/raio; ícones).
3. Stories de todos os primitivos customizados na SPEC-02.

## Notas de implementação (28/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Versões | Storybook 10.6, `msw-storybook-addon` 3, `@vitest/browser-playwright` 5 | Estáveis atuais, compatíveis com Vite 8 / Vitest 5 / React 18 / MSW 2 |
| MSW no Storybook | `mswLoader(setup)` de `msw-storybook-addon/csf3`; os handlers do app são *iniciais* do `setupWorker` | A v3 removeu `initialize()` e `parameters.msw`. Handlers iniciais valem para todas as stories e sobrevivem ao reset |
| Variação por story | `parameters.mockScenario` (loader grava em `kurio:mock-scenario`) | Mesma chave da SPEC-06/08. Stories não escrevem handlers avulsos: respostas fictícias só em `src/mocks` |
| `src/mocks` antecipado | `scenario-selection.ts` e `GET /api/health` (com testes) | Necessários para provar os decorators; a SPEC-06 constrói em cima |
| QueryClient | Criado em loader (`ctx.loaded.queryClient`) | O decorator de router precisa do mesmo cliente no contexto |
| Router | Story chega ao router por contexto (elemento React), router criado uma vez | Regras do React Compiler (`react-hooks` 7) proíbem ler/escrever ref no render |
| Sem `vitest.setup.ts` | O plugin do Storybook 10 aplica as anotações do preview sozinho | Template oficial do addon para Vitest ≥ 4 |
| `optimizeDeps.include` no projeto `storybook` | Lista explícita das dependências usadas nas stories | Sem ela, num cache limpo (CI) o Vite reotimiza no meio do run e as stories falham. **Ao usar dependência nova em story, inclua na lista** |
| Stories de infraestrutura | `.storybook/infra/` (título `Infra/Decorators`) | Usam React Query/Axios direto para provar o encanamento; não são componentes do app |
| `sonner` 1.5 → 2.0.8 | Atualizado | A 1.5 gerava `<li role="status">` dentro de `<ol>`: 2 violações do axe que também apareceriam no app |
| `Slider` | Um polegar por valor + prop `thumbLabels` | O shadcn renderizava um polegar só; a faixa de preço precisa de mín./máx. acessíveis |
| Foco visível global | `:focus-visible` com anel Kurio em `index.css` | Links e controles nativos fora dos primitivos ficavam com o anel azul do navegador |
| Escala tipográfica | Movida para `src/styles/typography.ts` | Tailwind, `cn` e Foundations leem da mesma fonte (o `cn` tinha uma cópia manual) |
| Foundations em MDX | Blocos envolvidos em `<Unstyled>` | O CSS das docs sobrescrevia os tamanhos de fonte das amostras |
| Devtools | Escondidos no Storybook (`VITE_DISABLE_DEVTOOLS`) | Apareciam no canvas das stories com `appRoutes` |
| Dados das stories | Textos do Figma nos primitivos | `src/mocks/fixtures` só existe na SPEC-06; stories de domínio (SPEC-10+) usam fixtures |
| `composeStories` | `render()` do Testing Library + `Story.play()` | `Story.run()` monta num root próprio que vaza DOM entre testes no jsdom |

## Critérios de aceite

- [ ] `npm run storybook` e `npm run build-storybook` funcionam.
- [ ] Fundo, fonte e tokens idênticos à aplicação.
- [ ] Painel a11y sem violações nos primitivos.
- [ ] Decorators de Query, Router e MSW prontos para as specs seguintes (demonstrar com uma story de exemplo que faz uma requisição mockada).
- [ ] `npm run test:stories` executa todas as stories (render + `play` + a11y) e passa.
- [ ] `Button.test.tsx` de exemplo usando `composeStories` (loading desabilita clique e expõe `aria-busy`; `shape="pill"` aplica a classe).
