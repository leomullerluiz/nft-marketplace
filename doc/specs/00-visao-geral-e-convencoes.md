# SPEC-00 — Visão geral, arquitetura e convenções

> Leia antes de qualquer outra spec. Ela define o padrão de camadas (facades), as convenções e a ordem de implementação. As specs 01–22 assumem tudo o que está aqui.

Fontes: [descritivo-do-projeto.md](../descritivo-do-projeto.md) (requisitos e avaliação) e [descritivo-interface-kurio.md](../descritivo-interface-kurio.md) (Figma, tokens e componentes).

## 1. Ordem de implementação

Cada spec só depende das anteriores. A ordem prioriza: (1) trocar a stack do template, (2) montar a fundação que todas as telas usam (tokens, Storybook, contratos, HTTP/facades, mocks, rotas, testes), (3) entregar as telas na ordem do fluxo de compra, deixando para o fim o que depende de quase tudo (tempo real no checkout, pedidos) e as auditorias.

| # | Spec | Depende de | Entrega principal |
| --- | --- | --- | --- |
| 01 | [Fundação e migração da stack](01-fundacao-e-migracao-da-stack.md) | — | Template limpo, dependências, TS estrito, scripts, env |
| 02 | [Design system e tokens](02-design-system-e-tokens.md) | 01 | Tokens Kurio, Roboto Mono, primitivos shadcn customizados, skeleton shimmer |
| 03 | [Storybook](03-storybook.md) | 02 | Storybook com decorators de Router/Query/MSW, Foundations e UI |
| 04 | [Contratos e domínio](04-contratos-e-dominio.md) | 01 | Schemas zod, tipos, ETH decimal, envelope de erro e de eventos |
| 05 | [Camada HTTP e padrão Facade](05-camada-http-e-facades.md) | 04 | Axios, erros normalizados, QueryClient, query keys, facades base |
| 06 | [Mocks MSW e cenários](06-mocks-msw-e-cenarios.md) | 04, 05 | Banco simulado, fixtures, handlers, cenários, reset, painel |
| 07 | [Roteamento e app shell](07-roteamento-e-app-shell.md) | 02, 05, 06 | TanStack Router, layouts, header/footer/nav mobile, 404, primeiro deploy |
| 08 | [Infra de testes E2E](08-infra-de-testes-e2e.md) | 06, 07 | Playwright, fixtures de cenário, relógio, projetos desktop/mobile (a infra de testes unitários nasce na 01 e cresce na 05/06) |
| 09 | [Sessão e autenticação](09-sessao-e-autenticacao.md) | 07, 08 | Login, cadastro, sessão, expiração, logout, guards, limpeza de cache |
| 10 | [Catálogo (Início)](10-catalogo-inicio.md) | 09 | Hero, busca, filtros, ordenação, paginação na URL, skeletons |
| 11 | [Detalhe do NFT](11-detalhe-do-nft.md) | 10 | Galeria, edições, quantidade, NFT inexistente |
| 12 | [Favoritos](12-favoritos.md) | 11 | Favoritar com update otimista e rollback |
| 13 | [Carrinho e cotação](13-carrinho-e-cotacao.md) | 11 | Carrinho visitante/usuário, merge no login, cupom, cotação |
| 14 | [Perfil do colecionador](14-perfil-do-colecionador.md) | 09 | Dados, avatar, senha, layout de conta |
| 15 | [Carteiras](15-carteiras.md) | 14 | Carteira principal e secundária |
| 16 | [Tempo real com Socket.IO](16-tempo-real-socket-io.md) | 13 | Cliente socket, dedupe/versão, reconexão, `nft.updated` |
| 17 | [Pagamento](17-pagamento.md) | 15, 16 | Formulário, carteira/rede, revisão, revalidação da cotação |
| 18 | [Pedidos e confirmação](18-pedidos-e-confirmacao.md) | 17 | Criação idempotente, `order.updated`, recibo, recuperação |
| 19 | [Acessibilidade e responsividade](19-acessibilidade-e-responsividade.md) | 10–18 | Passada transversal e desvios documentados |
| 20 | [Regressão visual e matriz de testes](20-regressao-visual-e-matriz-de-testes.md) | 08–19 | Baselines visuais e cobertura dos 12 cenários exigidos |
| 21 | [Performance e Lighthouse](21-performance-lighthouse.md) | 10, 11, 19 | LHCI versionado, 3 medições, mediana, análise |
| 22 | [Deploy e documentação](22-deploy-e-documentacao.md) | todas | Vercel, README, ARCHITECTURE.md, contratos |

```mermaid
flowchart LR
  s01[01 Stack] --> s02[02 Design system] --> s03[03 Storybook]
  s01 --> s04[04 Contratos] --> s05[05 HTTP + Facades] --> s06[06 MSW]
  s02 & s05 & s06 --> s07[07 Rotas + Shell] --> s08[08 E2E infra]
  s08 --> s09[09 Auth] --> s10[10 Catálogo] --> s11[11 Detalhe]
  s11 --> s12[12 Favoritos]
  s11 --> s13[13 Carrinho] --> s16[16 Tempo real]
  s09 --> s14[14 Perfil] --> s15[15 Carteiras]
  s15 & s16 --> s17[17 Pagamento] --> s18[18 Pedidos]
  s18 --> s19[19 A11y] --> s20[20 Visual] --> s21[21 Lighthouse] --> s22[22 Deploy + docs]
```

Paralelização possível depois da SPEC-09: Perfil/Carteiras (14–15) podem andar em paralelo com Catálogo/Detalhe/Carrinho (10–13).

## 2. Arquitetura em camadas (padrão Facade)

O projeto já usa React Query e um objeto `api` agrupado por recurso ([src/services/api.ts](../../src/services/api.ts)). As specs formalizam isso em cinco camadas, com uma regra: **a UI só conversa com facades**.

```text
┌──────────────────────────────────────────────────────────────┐
│ routes/        TanStack Router: validateSearch, beforeLoad,  │
│                loader (prefetch com *.queries.ts), component │
├──────────────────────────────────────────────────────────────┤
│ pages/         Composição da tela. Usa facades, passa props  │
│                para componentes de apresentação.             │
├──────────────────────────────────────────────────────────────┤
│ components/    Apresentação pura (props in, callbacks out).  │
│                Sem React Query, sem Axios. 100% Storybook.   │
├──────────────────────────────────────────────────────────────┤
│ facades/<dom>/ use<Dom>Facade(): estado de view + comandos.  │
│                Internamente: keys, queryOptions, mutations,  │
│                otimismo, invalidação, reação a eventos.      │
├──────────────────────────────────────────────────────────────┤
│ services/      api.<recurso>.<operação>() via Axios.         │
│                Valida resposta com schema zod de contracts/. │
├──────────────────────────────────────────────────────────────┤
│ contracts/     Schemas zod + tipos. Compartilhado com mocks/ │
└──────────────────────────────────────────────────────────────┘
        mocks/ (MSW REST + Socket.IO) fica FORA do app: só intercepta a rede.
        realtime/ (socket.io-client) entrega eventos às facades.
```

Regras (aplicadas por ESLint `no-restricted-imports`, ver SPEC-05):

| Camada | Pode importar | Não pode importar |
| --- | --- | --- |
| `components/**` | `components/ui`, `lib`, `contracts` (só tipos) | `facades`, `services`, `@tanstack/react-query`, `axios`, `mocks` |
| `pages/**` | `facades`, `components`, `lib` | `services`, `axios`, `@tanstack/react-query`, `mocks` |
| `routes/**` | `pages`, `facades/*/*.queries`, `facades/session` | `services`, `axios`, `mocks` |
| `facades/**` | `services/api`, `contracts`, `realtime`, `lib`, React Query | `components`, `pages`, `mocks` |
| `services/**` | `contracts`, `lib`, `axios` | tudo acima, `mocks` |
| `mocks/**` | `contracts`, `lib` | `facades`, `services`, `components`, `pages` |

Exemplo da forma de uma facade (detalhe na SPEC-05):

```ts
// src/facades/cart/use-cart-facade.ts
export function useCartFacade(): CartFacade {
  const scope = useCartScope();                       // user:<id> | guest:<token>
  const query = useQuery(cartQueries.detail(scope));
  const add = useAddCartItemMutation(scope);
  return {
    cart: query.data,
    view: toViewState(query),                         // loading | empty | error | success
    isRefreshing: query.isFetching && !query.isPending,
    addItem: (input) => add.mutateAsync(input),
    retry: () => query.refetch(),
  };
}
```

## 3. Estrutura de pastas alvo

```text
src/
  main.tsx                 bootstrap: inicia mocks (se habilitados) e renderiza
  app/                     providers.tsx, query-client.ts, router.tsx
  routes/                  rotas file-based do TanStack Router (finas)
  pages/<tela>/            composição de cada tela
  components/
    ui/                    shadcn customizado
    layout/                SiteHeader, SiteFooter, MobileBottomNav, MobileTopBar, AccountSidebar
    marketplace/<grupo>/   catalog, home, product, checkout, auth, account, feedback
  facades/<domínio>/       session, catalog, nft, favorites, cart, quote, checkout, orders, profile, wallets, realtime
  services/                http/ (axios), api/<recurso>.service.ts, api.ts (agregador)
  contracts/               schemas zod + tipos
  realtime/                socket.io-client, roteador de eventos, dedupe
  lib/                     eth.ts, format.ts, storage.ts, ids.ts, utils.ts
  content/                 textos editoriais estáticos (hero, promos, blog, footer)
  mocks/                   MSW: db, fixtures, handlers, socket, scenarios, control, devtools
  test/                    setup do Vitest, msw-server (node), render/renderHook com providers
tests/e2e/                 Playwright
.storybook/                configuração do Storybook
docs/                      contracts.md, events.md (gerados na SPEC-22)
```

## 4. Convenções

- **Idioma**: código, tipos e nomes de arquivo em inglês; textos de UI, URLs e documentação em pt-BR (`/carrinho`, `?pagina=2`).
- **Arquivos**: `kebab-case.tsx`; componentes exportados em `PascalCase`; hooks `use-*.ts`.
- **Testes unitários**: `*.test.ts(x)` ao lado do arquivo testado; helpers em `src/test/`.
- **Stories**: colocadas ao lado do componente (`nft-card.stories.tsx`), título seguindo a árvore da seção "Estrutura do Storybook" do descritivo de interface.
- **ETH**: sempre `EthString` (string decimal). Nunca `number` para valores monetários (SPEC-04).
- **Datas**: ISO 8601 no transporte; formatação `pt-BR` na UI.
- **Erros**: todo erro que chega à UI é `AppError` (SPEC-05), nunca `AxiosError` cru.
- **Acessibilidade**: todo componente interativo nasce com foco visível, label e story com `addon-a11y` sem violações.
- **Commits**: um commit por spec (ou por bloco coerente dentro dela), mensagem no imperativo.

## 5. Estratégia de testes

Três níveis, todos usando os **mesmos handlers MSW** e as mesmas fixtures (nenhum teste cria resposta de negócio fictícia; a única exceção são testes de transporte — interceptors, retry, cancelamento, timeout, contrato violado — que registram handlers de teste para ecoar cabeçalhos ou forçar um status):

| Nível | Ferramenta | O que cobre | Onde |
| --- | --- | --- | --- |
| Unitário puro | Vitest | `lib/` (ETH, formatação, storage), schemas de `contracts/`, lógica do banco simulado e dos cenários (`mocks/db`), dedupe/versão do tempo real, mapeamento URL ↔ query | `*.test.ts` ao lado do arquivo |
| Unitário de integração | Vitest + Testing Library + `msw/node` | `services/` (Axios + normalização de erro), facades (`renderHook`: cache, invalidação, otimismo/rollback, idempotência), componentes (interação, validação, limites, a11y com `vitest-axe`) | `*.test.ts(x)` ao lado do arquivo |
| Componentes no Storybook | `@storybook/addon-vitest` | `play` functions das stories rodando como testes no Vitest (modo browser) | `*.stories.tsx` |
| E2E | Playwright | Fluxos do enunciado §9, regressão visual | `tests/e2e/` |

Metas de cobertura (`@vitest/coverage-v8`, falha o `npm run test:coverage` abaixo disso):

| Pasta | Linhas/branches |
| --- | --- |
| `src/lib`, `src/contracts`, `src/realtime` | ≥ 90% |
| `src/mocks/db`, `src/mocks/scenarios` | ≥ 85% |
| `src/facades`, `src/services` | ≥ 80% |
| `src/components/marketplace` | ≥ 70% |
| Global | ≥ 75% |

Regra de ouro: o que é lógica (cálculo, regra de negócio, reconciliação, guarda de versão) tem teste unitário; o que é fluxo entre telas tem E2E. Cada spec lista as duas coisas.

## 6. Definition of Done (vale para toda spec)

1. `npm run typecheck` e `npm run lint` sem erros.
2. Componentes novos com stories (estados: default, loading, vazio, erro, variantes) e sem violações no painel a11y.
3. Facades novas sem import de UI; componentes novos sem import de React Query/Axios (lint garante).
4. Testes unitários da spec passando (`npm run test:unit`) e metas de cobertura da pasta mantidas.
5. Testes E2E da spec passando em `chromium-desktop` e `chromium-mobile`.
6. Funciona em 390, 768 e 1440 px sem overflow horizontal.
7. Contratos/eventos novos refletidos em `docs/contracts.md` / `docs/events.md`.
8. Nenhuma resposta fictícia fora de `src/mocks/`.

## 7. Matriz de rastreabilidade (requisito → spec)

| Requisito do enunciado | Specs |
| --- | --- |
| §2 Stack obrigatória | 01, 03, 05, 06, 07, 08, 16, 21 |
| §3 Telas (Início, Detalhe, Carrinho, Pagamento, Confirmação, Login, Cadastro, Perfil, Carteiras) | 10, 11, 13, 17, 18, 09, 09, 14, 15 |
| §3 Catálogo e detalhe | 10, 11, 12 |
| §3 Carrinho | 13, 16 |
| §3 Pagamento e confirmação | 17, 18 |
| §3 Conta e sessão | 09, 14, 15 |
| §4 Integração e estado, otimismo, política de cache | 05, 12, 22 |
| §5 Contratos REST | 04, 06, 22 |
| §6 Mocking, cenários, socket binding | 06, 16 |
| §7 Tempo real | 16, 18 |
| §8 Interface, responsividade, a11y, skeletons | 02, 07, 19 |
| §9 Playwright (12 cenários + visual) | 08, 20 e seção "Testes" de cada spec |
| Testes unitários (pedido do time, fora do enunciado) | 01 (infra), 05/06 (helpers), seção "Testes unitários" de cada spec, 20 (cobertura) |
| §10 Lighthouse | 21 |
| §12 Entrega, deploy, README, ARCHITECTURE | 22 |
| Eliminatórios | Stack efetiva (01–08), fluxos reais (09–18), compra só com resposta da simulação (18), isolamento por usuário (05, 09, 16), eventos só via socket (16), E2E executável (08) |

## 8. Decisões globais

| Tema | Decisão |
| --- | --- |
| Marca | Kurio (o "GreenMint" do arquivo Figma não aparece na UI) |
| Tema | Somente escuro, tokens em `:root`; remover `next-themes` e toggle |
| Tailwind | Manter v3 (padrão atual do projeto) com variáveis HSL |
| Gerenciador de pacotes | npm (`package-lock.json`); remover `bun.lockb` |
| Breakpoints | base 0–767 (mobile), `md` 768–1279 (tablet), `xl` ≥ 1280 (desktop Figma) |
| Login/Cadastro | `AuthDialog` sobre a página atual (desktop) e tela cheia (mobile); rotas `/entrar` e `/cadastro` para acesso direto |
| Carrinho | Sempre no servidor simulado: visitante identificado por `X-Cart-Token`, mesclado ao autenticar |
| Totais | Sempre vindos da cotação da API; o cliente nunca soma valores para exibir total |
| Ações fora do escopo | Visíveis, mas `aria-disabled` com texto "Indisponível nesta demonstração" (nunca simulam sucesso) |
