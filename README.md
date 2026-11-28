# Kurio — Marketplace de NFTs

Marketplace de NFTs em React + TypeScript com TanStack Router, TanStack Query, Axios, Socket.IO, Tailwind CSS, shadcn/ui, MSW, Playwright e Lighthouse.

> README provisório. A versão completa (credenciais fictícias, cenários de mock, fluxos de falha) é escrita na [SPEC-22](doc/specs/22-deploy-e-documentacao.md).

## Documentação do projeto

- [Descritivo do projeto](doc/descritivo-do-projeto.md): requisitos e critérios de avaliação.
- [Descritivo da interface](doc/descritivo-interface-kurio.md): Figma, tokens e componentes.
- [Specs de implementação](doc/specs/00-visao-geral-e-convencoes.md): arquitetura (padrão Facade), convenções e ordem de implementação.

## Requisitos

- Node.js 22.12+ (versão de referência em `.nvmrc`)
- npm

## Setup

```sh
npm ci
npx playwright install chromium   # necessário para testes E2E
```

Variáveis de ambiente estão documentadas em [.env.example](.env.example). Os arquivos `.env.development`, `.env.demo` e `.env.test` já trazem os valores de cada modo; para sobrescrever localmente, crie um `.env.local`.

## Comandos

| Comando                           | O que faz                                                                 |
| --------------------------------- | ------------------------------------------------------------------------- |
| `npm run dev`                     | Servidor de desenvolvimento com mocks (http://localhost:8080)             |
| `npm run build`                   | Typecheck + build de produção                                             |
| `npm run build:demo`              | Build de demonstração (mocks ligados), usado no deploy e no Lighthouse    |
| `npm run preview`                 | Serve o build em http://localhost:4173                                    |
| `npm run typecheck`               | Verificação de tipos (modo estrito)                                       |
| `npm run lint`                    | ESLint, incluindo as fronteiras entre camadas                             |
| `npm run format` / `format:check` | Prettier                                                                  |
| `npm run storybook`               | Storybook em http://localhost:6006 (design system, docs e telas)          |
| `npm run build-storybook`         | Storybook estático em `storybook-static/`                                 |
| `npm test`                        | Vitest em modo watch (unitários + stories)                                |
| `npm run test:unit`               | Testes unitários (jsdom)                                                  |
| `npm run test:coverage`           | Testes unitários com cobertura (`coverage/index.html`)                    |
| `npm run test:stories`            | Cada story como teste em Chromium: render, `play` e acessibilidade (axe)  |
| `npm run test:e2e`                | Playwright: gera o build de teste, sobe o preview e roda desktop e mobile |
| `npm run test:e2e:ui`             | Playwright em modo interativo                                             |
| `npm run msw:init`                | Gera o service worker do MSW em `public/`                                 |

O comando de auditoria Lighthouse entra na SPEC-21. `test:stories` e `test:e2e` precisam do
Chromium do Playwright (`npx playwright install chromium`). O CI (`.github/workflows/ci.yml`) roda
todas as verificações e publica `playwright-report/` e `coverage/` como artefatos.

## Rotas

| Rota                                  | Tela                                                                                     | Acesso       |
| ------------------------------------- | ---------------------------------------------------------------------------------------- | ------------ |
| `/`                                   | Início (catálogo: `?busca`, `colecoes`, `redes`, `min`, `max`, `aba`, `ordem`, `pagina`) | público      |
| `/nft/:id`                            | Detalhe (`?edicao`)                                                                      | público      |
| `/carrinho`                           | Carrinho                                                                                 | público      |
| `/entrar`, `/cadastro`                | Login e cadastro (`?redirect`, `?motivo=sessao-expirada`), com a Início ao fundo         | só deslogado |
| `/checkout/pagamento`, `/pedidos/:id` | Pagamento e estado do pedido                                                             | privado      |
| `/perfil`, `/carteiras`, `/favoritos` | Área de conta                                                                            | privado      |

Rotas privadas sem sessão redirecionam para `/entrar?redirect=<destino>`. Em qualquer tela,
`?auth=entrar` (ou `cadastro`) abre o diálogo de login sobre ela, como faz o botão Entrar do header.
Rota inexistente mostra
o 404; NFT ou pedido inexistente mostra a mensagem específica. O deploy (Vercel) usa
`vercel.json`: `build:demo` e rewrite SPA, para acesso direto e refresh em qualquer rota.

## Sessão

- Login, cadastro e logout pelo diálogo (modal no desktop/tablet, tela cheia no mobile).
- A sessão fica em `localStorage['kurio:session']` (`{ token, expiresAt, userId }`, nunca a senha)
  e é validada com `GET /auth/session` antes das rotas carregarem, então sobrevive ao refresh.
- Expiração pelo relógio (`expiresAt`) ou por 401: em tela pública aparece um aviso com "Entrar";
  em tela privada vai para o login e volta para a mesma tela depois de entrar.
- Sair, expirar ou entrar com outra conta limpa os dados privados, o carrinho e os rascunhos de
  checkout de outra pessoa. Login e logout também valem entre abas.
- Ao entrar, os itens do carrinho de visitante vão para o carrinho da conta.

Token em `localStorage` é legível por JavaScript (risco em caso de XSS). Com backend real, o
recomendado é cookie `httpOnly`; o MSW não emula esse cookie de forma realista.

## Testes E2E (Playwright)

Rodam contra o build de teste (`.env.test`: MSW ligado, painel desligado, latência fixa) servido
em http://localhost:4173, nos projetos `chromium-desktop` (1440×900) e `chromium-mobile`
(390×844); `chromium-tablet` (768×1024) roda só os testes marcados `@responsive`. O relatório HTML
fica em `playwright-report/`; falhas guardam trace, screenshot e vídeo em `test-results/`.

```ts
import { expect, test } from '../fixtures/test';

test.use({ scenario: 'payment-rejected' }); // cenário do teste (padrão: "default")

test('exemplo', async ({ page, mocks }) => {
  await page.goto('/nft/emerald-ape-042');
  await mocks.updateNft('emerald-ape-042', { price: '1.25' }); // banco + evento de socket
  expect((await mocks.state()).orders).toHaveLength(0);
});
```

- Cada teste começa com o banco simulado resetado e o cenário próprio; recarregar a página não
  reseta (o refresh mantém o estado, como para o usuário).
- `mocks` (`tests/e2e/fixtures/mocks.ts`) usa a mesma API de `window.__kurioMocks`.
- `loginViaApi(page, 'ana')` entra sem passar pela tela; `page.clock` controla o tempo.
- Page objects em `tests/e2e/pages/`, um arquivo de teste por cenário em `tests/e2e/specs/`.
- `BASE_URL=https://… npx playwright test` roda contra outro endereço (ex.: o deploy).

## API simulada (MSW)

Não há backend: o MSW intercepta a rede no navegador (REST via Service Worker, Socket.IO via
`@mswjs/socket.io-binding`) com um banco simulado persistido em `localStorage`. Ligado por
`VITE_ENABLE_MOCKS=true` (padrão em dev, demo e testes).

### Credenciais fictícias

| Usuário     | E-mail            | Senha        | Estado inicial                                |
| ----------- | ----------------- | ------------ | --------------------------------------------- |
| Ana Lima    | `ana@kurio.dev`   | `Kurio@2026` | Carteiras principal e secundária, 2 favoritos |
| Bruno Costa | `bruno@kurio.dev` | `Kurio@2026` | Sem carteiras, 1 item no carrinho             |

Cupons: `KURIO10` (10%), `GENESIS5` (0.05 ETH), `EXPIRADO` (expirado). Qualquer outro é inválido.

### Cenários

Escolha por URL (`?__scenario=slow` ou combinados: `?__scenario=slow,favorites-fail`), pelo painel
**Mocks** (canto inferior esquerdo, com `VITE_ENABLE_MOCK_PANEL=true`) ou pelo console
(`__kurioMocks.setScenario('slow')`). A escolha fica salva até mudar ou resetar.

| Cenário                 | O que simula                                                    |
| ----------------------- | --------------------------------------------------------------- |
| `default`               | Sucesso, latência variável, pagamento confirmado em 3s          |
| `empty`                 | Catálogo sem resultados                                         |
| `slow`                  | Latência de 2 a 4s (skeletons)                                  |
| `out-of-order`          | Buscas respondem fora de ordem                                  |
| `offline`               | Sem rede e socket recusando conexão                             |
| `server-error`          | 500 no catálogo e no detalhe                                    |
| `flaky`                 | 503 nas 2 primeiras chamadas de cada rota                       |
| `session-expired`       | Sessão expira 10s após o login                                  |
| `forbidden`             | 403 ao consultar pedido                                         |
| `signup-conflict`       | `novo@kurio.dev` já cadastrado                                  |
| `favorites-fail`        | Falha ao favoritar/desfavoritar                                 |
| `price-change-checkout` | Preço sobe 10% na revisão do pedido                             |
| `sold-out-checkout`     | Edição esgota na revisão do pedido                              |
| `order-timeout`         | Pedido gravado, resposta não chega (recupera pela idempotência) |
| `payment-rejected`      | Pagamento recusado                                              |
| `payment-slow`          | Pedido pendente por 20s                                         |
| `wallet-refused`        | Carteira recusa a conexão                                       |

### Reset e controle

- **Resetar tudo**: botão no painel, ou `__kurioMocks.reset()` / `__kurioMocks.reset('slow')` no console.
  Volta integralmente às fixtures e limpa o estado da aplicação (`kurio:*`).
- `__kurioMocks.nft.update('emerald-ape-042', { price: '1.31' })` muda preço/estoque e emite `nft.updated`.
- `__kurioMocks.orders.resolve(id, 'confirmed' | 'rejected')`, `__kurioMocks.session.expire()`,
  `__kurioMocks.socket.drop()` / `.setOffline(true)` / `.replayLast()` / `.emitStale(id)`.
- `__kurioMocks.getState()` mostra o banco, o log de requisições e os eventos emitidos.
