# SPEC-10 — Catálogo (Início)

> Depende de: 09 · Desbloqueia: 11

## Objetivo

Tela inicial com hero, catálogo pesquisável/filtrável/ordenável/paginado com estado na URL, NFT em destaque, promos, blog e footer, em desktop e mobile. Atende §3 "Início" e "Catálogo", §8 (skeletons) e o teste §9.1 e §9.12.

## Estado na URL

Search schema da rota `/` (zod, com `fallback` para valores inválidos):

| Param | Tipo | Default | API |
| --- | --- | --- | --- |
| `busca` | string (trim, ≤ 60) | — | `q` |
| `colecoes` | string[] (slugs) | `[]` | `collections` |
| `redes` | `('ethereum'\|'polygon'\|'solana')[]` | `[]` | `networks` |
| `min`, `max` | EthString | — | `minPrice`, `maxPrice` |
| `aba` | `'todos' \| 'novos' \| 'em-alta'` | `todos` | `tab` (`all/new/trending`) |
| `ordem` | `'recentes' \| 'menor-preco' \| 'maior-preco' \| 'populares'` | `recentes` | `sort` |
| `pagina` | int ≥ 1 | 1 | `page` (pageSize 9 desktop/tablet, 10 mobile) |

- Defaults não aparecem na URL (`search middleware stripSearchParams`).
- Mapeamento URL ↔ `CatalogQuery` em `facades/catalog/catalog-url.ts` (puro, testado).
- **Qualquer mudança de filtro, busca, aba ou ordem zera `pagina`** (regra no `updateSearch` da facade).
- Busca: digitação com debounce de 300ms e `replace: true` (não polui o histórico); filtros, ordem, aba e página usam `push` (voltar/avançar restaura cada estado).
- Página acima de `totalPages` (ex.: link antigo) → facade corrige para a última página com `replace`.

## Facade (`src/facades/catalog/`)

```ts
interface CatalogFacade extends Facade<CatalogPage> {
  query: CatalogUrlState;                       // estado atual da URL tipado
  items: NftSummary[];
  meta: PageMeta | undefined;
  facets: Facets | undefined;
  setSearch(text: string): void;
  toggleCollection(slug: string): void;
  toggleNetwork(n: Network): void;
  setPriceRange(min?: EthString, max?: EthString): void;
  setTab(tab: Tab): void;
  setSort(sort: Sort): void;
  goToPage(page: number): void;
  clearFilters(): void;
  activeFilterCount: number;
}
```

- `useQuery({ ...catalogQueries.list(apiQuery), placeholderData: keepPreviousData })`, `queryFn` com `signal` (respostas obsoletas abortadas e descartadas).
- Loader da rota: `ensureQueryData(catalogQueries.list(apiQuery))` + `prefetchQuery(featuredQueries.home())`.
- `useFeaturedFacade()`: `GET /nfts/featured` para hero (artes) e `FeaturedNftBanner`.
- Prefetch da próxima página ao ficar ocioso; prefetch do detalhe em hover/foco do card (`preload: 'intent'` do `Link`).

## Layout

### Desktop (≥ 1280)

1. `HeroBanner`: "Bem-vindo à Kurio", "SEJA DONO DO FUTURO DA ARTE DIGITAL" (`h1`, `text-display`), texto, EXPLORAR (rola até `#catalogo` e move o foco para o título do catálogo), arte, 3 indicadores (`Carousel`, autoplay desligado com `prefers-reduced-motion` e pausável; indicadores são botões com `aria-label="Slide 2 de 3"`).
2. `#catalogo`: `grid-cols-[300px_1fr] gap-12`.
   - Esquerda: `FilterSidebar` (Coleções A–Z com contagem, multi-seleção por checkbox; `PriceRangeFilter` com `Slider` de 2 polegares + inputs numéricos + Aplicar; Rede com contagem) e `FeaturedNftBanner`.
   - Direita: `CatalogToolbar` (abas + "Ordenar por" em `Select`), chips de filtros ativos com "Limpar filtros", resumo "Mostrando 1–9 de 60", `NftGrid` 3 colunas, `Pagination`.
3. Promos (2 `PromoCard`), Blog "Diário da Cunhagem" (4 `BlogCard`), Footer. "Ler mais" e "Explorar" dos promos: promos levam ao catálogo com filtro (ex.: `?aba=novos`); posts do blog são editoriais (fora do escopo) e ficam sem link, com selo "Em breve".

### Tablet (768–1279)

Header desktop; filtros em `Sheet` lateral aberto por botão "Filtros (n)"; grade de 2 colunas (3 a partir de 1024).

### Mobile (< 768)

Busca "Explorar coleções" + botão filtros (`Sheet` `side="bottom"` com o mesmo `FilterSidebar` e botão "Ver N resultados"); `HeroBanner` mobile ("SEJA DONO DA CULTURA DIGITAL", "EXPLORAR →", 2 artes); abas com rolagem horizontal; `NftGrid` 2 colunas com deslocamento (2ª coluna com `translate-y` só visual, ordem DOM preservada); paginação simplificada ("Anterior · 2 de 7 · Próxima"); `MobileBottomNav`.

## Componentes (`components/marketplace/catalog` e `home`)

| Componente | Props principais | Estados |
| --- | --- | --- |
| `NftCard` | `nft`, `variant: 'default' \| 'mobile' \| 'compact'`, `isFavorite`, `onFavorite`, `onAddToCart`, `href` | hover/foco com 3 ações (carrinho, favoritar, ampliar) também acessíveis por teclado (`:focus-within`); badge RARO; promocional; skeleton |
| `PriceTag` | `value`, `oldValue?`, `size` | normal, promocional (preço antigo riscado + texto `sr-only` "preço anterior") |
| `NftGrid` | `items`, `view`, `columns`, `isRefreshing`, `skeletonCount` | loading (skeletons com mesmas dimensões), vazio, erro, refreshing (opacidade + `aria-busy`) |
| `CatalogToolbar`, `FilterSidebar`, `FilterGroup`, `PriceRangeFilter`, `SearchField`, `ActiveFilterChips` | valores + callbacks | combinados, com contagem |
| `HeroBanner`, `FeaturedNftBanner`, `PromoCard`, `BlogCard`, `SectionHeader` | conteúdo | desktop, mobile, skeleton |

Ações do card: "Adicionar ao carrinho" adiciona a edição padrão disponível (a mais barata com estoque) via `useCartFacade` (SPEC-13; até lá, navega ao detalhe); "Favoritar" via SPEC-12; "Ampliar" abre `Dialog` com a arte grande.

## Estados

| Estado | UI |
| --- | --- |
| Carregando (1ª vez) | 9 skeletons de card + skeleton dos filtros, mesmas dimensões |
| Atualizando (troca de filtro) | grade anterior com `opacity-60` e `aria-busy`, barra fina de progresso; sem skeleton |
| Vazio | `EmptyState` "Nenhum NFT encontrado para esses filtros" + "Limpar filtros" |
| Erro | `ErrorState` com mensagem e "Tentar novamente" (`retry`); filtros continuam utilizáveis |
| Erro com dado anterior | mantém grade + aviso inline "Não foi possível atualizar" |

Anúncio `aria-live="polite"`: "60 NFTs encontrados" após cada mudança de resultado.

## Storybook

`NftCard` (Default, OnSale, Rare, HoverActions via `play`, Favorited, Mobile, Compact, Loading), `PriceTag`, `NftGrid` (Desktop3Cols, MobileMasonry, Loading, Empty, Error, Refreshing), `FilterSidebar` (Default, WithSelection, Combined), `PriceRangeFilter` (teclado), `CatalogToolbar`, `HeroBanner` (Desktop, Mobile), `FeaturedNftBanner`, `PromoCard`, `BlogCard`. `Pages/Home`: Desktop, Mobile, SlowNetwork, Empty, ServerError.

## Testes unitários

- `facades/catalog/catalog-url.test.ts`: URL → `CatalogQuery` e volta (idempotente); defaults omitidos; valores inválidos caem no default; arrays ordenados para keys estáveis (`['musica','arte-digital']` e o inverso geram a mesma key).
- `facades/catalog/update-search.test.ts`: mudar filtro/busca/aba/ordem zera `pagina`; mudar página não zera filtros.
- `facades/catalog/use-catalog-facade.test.tsx` (MSW node, cenário `out-of-order`): digitar "ape" e depois "apex" rapidamente → o resultado final é o de "apex" mesmo com "ape" respondendo depois; a requisição de "ape" é abortada (contador de `signal.aborted` no handler).
- Mesmo arquivo: `keepPreviousData` mantém itens durante a troca e `isRefreshing` fica `true`; erro após sucesso mantém dados e expõe `error`.
- `components/marketplace/catalog/filter-sidebar.test.tsx`: checkboxes com nome acessível incluindo contagem; seleção múltipla chama callbacks corretos.
- `components/marketplace/catalog/price-range-filter.test.tsx`: setas do teclado movem os polegares; min > max é bloqueado com mensagem; inputs aceitam vírgula e ponto e emitem `EthString`.
- `components/marketplace/catalog/nft-card.test.tsx`: ações visíveis no foco por teclado; preço promocional com texto acessível; `axe` sem violações.

## Testes E2E

`specs/01-catalogo.spec.ts` (§9.1):

1. Busca "Ape" → URL `?busca=Ape`, resultados contêm "Emerald Ape #042".
2. Filtros combinados (Música + Polygon + faixa de preço) → URL com todos, resultados respeitam todos (conferir preço/rede nos cards), contagem anunciada.
3. Ir para a página 2, depois mudar ordenação → volta para a página 1.
4. Ordenação "Menor preço" → preços crescentes.
5. Voltar/avançar do navegador restaura filtros, ordem e página; refresh mantém tudo.
6. Cenário `empty` → estado vazio com "Limpar filtros".
7. Cenário `out-of-order` → resultado final corresponde à última busca.
8. `@mobile`: filtros pelo `Sheet`, foco preso e retorno ao botão.

`specs/12-skeletons.spec.ts` (§9.12, parte catálogo): cenário `slow` com relógio → skeletons visíveis com `aria-busy`; cenário `server-error` → erro + "Tentar novamente"; trocar para `default` e tentar de novo → grade carregada.

## Critérios de aceite

- [ ] Todos os parâmetros na URL, restaurados por histórico e refresh.
- [ ] Filtros combináveis; mudança de filtro reinicia paginação.
- [ ] Respostas obsoletas abortadas e descartadas.
- [ ] Skeletons sem CLS (verificado na SPEC-21) e respeitando movimento reduzido.
- [ ] Layout fiel ao Figma em 1440 e 390; tablet coerente em 768.

## Notas de implementação (28/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Loader da rota `/` | `prefetchQuery` sem `await` (catálogo e destaque), com `loaderDeps` = search | Com `await`, a navegação ficaria presa no router: a 1ª carga não mostraria skeletons e a troca de filtro não usaria `keepPreviousData` |
| `isRefreshing` do catálogo | Só quando há dados anteriores de outra consulta em tela (`isPlaceholderData`) | Refetch em segundo plano dos mesmos dados não esmaece a grade (o axe reprovava o contraste a 60% sem motivo) |
| Abortar resposta obsoleta | O React Query aborta o `signal` da consulta que perdeu o observador; o teste confere o `signal` entregue ao service | No jsdom o aborto do XHR não chega ao `request.signal` do handler MSW |
| Busca | Digitação: debounce de 300ms com `replace`; Enter/limpar: na hora com `push` | Histórico não guarda cada tecla |
| Navegação dos filtros | `resetScroll: false` e `hashScrollIntoView: false`; trocar de página leva ao topo do catálogo e foca o título | Filtrar não pode pular a página para o topo |
| Abas | `activationMode="manual"` (Enter/Espaço ativam) | Setas não disparam uma busca e uma entrada de histórico por aba |
| Tamanho da página | 9 a partir de 768px, 10 abaixo (`matchMedia`), também no loader | Grade 3×3 / 2 colunas |
| Faixa na URL | `min`/`max` tipados como `EthString` no schema; `min > max` em link editado é invertido | A API recusaria a consulta |
| Título do hero no mobile | Texto visual "Seja dono da cultura digital" (`aria-hidden`); o nome acessível continua o principal | Figma usa títulos diferentes; um único `<h1>` com nome estável |
| Favoritar e carrinho no card | Favoritar só aparece com `onFavorite` (SPEC-12); "Adicionar ao carrinho" leva ao detalhe até a SPEC-13 | Nunca simular sucesso |
| Busca nos breakpoints | Header (≥ 1024), campo do catálogo (768–1023), topo da página com o botão Filtros (< 768) | Uma busca visível por largura; formulários `search` com nomes distintos |
| Layout mobile | Trilhas das grades em `minmax(0,1fr)` | As abas sem quebra alargavam a coluna e criavam rolagem horizontal (achado no E2E: o painel de filtros ficava mais largo que a tela) |
| Painel de filtros | Área rolável com `min-h-0` | A lista transbordava por cima do botão "Ver N resultados" (achado no E2E mobile) |
