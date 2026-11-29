# Testes

Quatro suítes, todas contra a mesma API simulada (MSW + Socket.IO simulado):

| Suíte                                      | Onde                     | Comando                      |
| ------------------------------------------ | ------------------------ | ---------------------------- |
| Unitários e de integração (jsdom)          | `src/**/*.test.{ts,tsx}` | `npm run test:unit`          |
| Cobertura com metas por pasta              | idem                     | `npm run test:coverage`      |
| Stories (Chromium, axe em cada story)      | `src/**/*.stories.tsx`   | `npm run test:stories`       |
| E2E (Playwright, desktop, mobile e tablet) | `tests/e2e/specs/`       | `npm run test:e2e`           |
| Regressão visual (Playwright, `@visual`)   | `tests/e2e/visual/`      | `npm run test:visual:docker` |

Antes do primeiro E2E: `npx playwright install chromium`.

## Unitários e cobertura

- `npm run test:unit` roda tudo; `npx vitest run --project unit src/facades/checkout` roda uma pasta; `npm test` fica em modo watch.
- `npm run test:coverage` gera `coverage/` (HTML em `coverage/index.html`) e **falha** abaixo das metas de `vitest.config.ts`:

| Pasta                                         | Meta (linhas e branches) |
| --------------------------------------------- | ------------------------ |
| `src/lib/`, `src/contracts/`, `src/realtime/` | ≥ 90%                    |
| `src/mocks/db/`, `src/mocks/scenarios/`       | ≥ 85%                    |
| `src/services/`, `src/facades/`               | ≥ 80%                    |
| `src/components/marketplace/`                 | ≥ 70%                    |
| Projeto todo                                  | ≥ 75%                    |

- Ferramentas de teste em `src/test/`: `renderApp` (app real em memória), `renderWithProviders` / `renderHookWithProviders` (Query + router, com `session` e `realtime` falso), `loginAs`, `expectNoA11yViolations`, `contract-samples`.

## Stories

`npm run test:stories` renderiza cada story no Chromium, executa o `play` e falha com qualquer violação do axe (`a11y.test: 'error'`). Para ver no navegador: `npm run storybook`.

## E2E

- `npm run test:e2e` gera o build de teste (`.env.test`: mocks ligados, latência fixa, semente fixa), sobe o preview na porta 4173 e roda os três projetos:
  - `chromium-desktop` (1440 × 900): tudo menos `@mobile`;
  - `chromium-mobile` (390 × 844): tudo menos `@desktop`;
  - `chromium-tablet` (768 × 1024): só `@responsive`.
- Um arquivo ou um teste: `npx playwright test tests/e2e/specs/05-carrinho.spec.ts -g "cupons"`; um projeto: `--project chromium-mobile`; interface: `npm run test:e2e:ui`.
- Cada teste começa com o banco simulado zerado e o cenário de `test.use({ scenario: '…' })`; `mocks` (fixture) controla o servidor: `updateNft`, `resolveOrder`, `dropSocket`, `setSocketOffline`, `replayLastEvent`, `emitStaleEvent`, `state()`.
- Contra um deploy: `BASE_URL=https://… npx playwright test` (nenhum servidor local).

### Depurar

- Falhas guardam trace, vídeo e screenshot em `test-results/`. Abra o trace com `npx playwright show-trace test-results/<pasta-do-teste>/trace.zip` (linha do tempo, DOM, rede e console de cada passo).
- Relatório HTML: `npx playwright show-report` (pasta `playwright-report/`).
- Passo a passo com o navegador aberto: `npx playwright test <arquivo> --debug`.

## Regressão visual

- Telas: Início, Detalhe, Carrinho e Pagamento (obrigatórias) e Login, Recibo confirmado, Perfil, Carteiras e 404, em `chromium-desktop` e `chromium-mobile`.
- Baselines versionadas em `tests/e2e/__screenshots__/{projeto}/visual/…`.
- **Sempre no container oficial do Playwright** (mesma versão do lockfile), porque a renderização de fontes muda entre macOS e Linux:
  - comparar: `npm run test:visual:docker`;
  - gerar/atualizar: `npm run test:visual:update:docker` (só em PR que muda o visual de propósito, com o diff revisado).
- O script (`scripts/visual-docker.sh`) usa um volume `kurio-visual-node-modules` para o `node_modules` do Linux (o primeiro run faz `npm ci`). Exige o Docker rodando.
- `npm run test:e2e` não inclui `@visual`; `npm run test:visual` roda na máquina local (útil só para depurar, não para gerar baselines).
- Estabilidade: relógio fixo (29/07/2026), cenário `default` com latência fixa e semente fixa, `reducedMotion: 'reduce'`, animações desligadas, fontes locais aguardadas (`document.fonts.ready`) e imagens decodificadas antes do screenshot (`tests/e2e/visual/stable.ts`).
- Diferença encontrada: o relatório HTML mostra esperado × atual × diff.

## Matriz dos 12 cenários (§9)

| #   | Cenário                                                 | Arquivo                            | Projetos                         |
| --- | ------------------------------------------------------- | ---------------------------------- | -------------------------------- |
| 1   | Busca, filtros, ordenação, paginação, histórico         | `01-catalogo.spec.ts`              | desktop, mobile                  |
| 2   | Acesso direto ao detalhe e inexistente                  | `02-detalhe.spec.ts`               | desktop, mobile                  |
| 3   | Cadastro, login, expiração, logout, troca de usuário    | `03-sessao.spec.ts`                | desktop, mobile                  |
| 4   | Favoritos com falha e recuperação                       | `04-favoritos.spec.ts`             | desktop, mobile                  |
| 5   | Carrinho, quantidades, remoção, cupom, refresh/login    | `05-carrinho.spec.ts`              | desktop, mobile                  |
| 6   | Compra completa até o recibo                            | `06-compra-completa.spec.ts`       | desktop, mobile                  |
| 7   | Falha de pagamento, clique repetido, timeout            | `07-falhas-pagamento.spec.ts`      | desktop (refresh: também mobile) |
| 8   | Perfil, avatar, senha, carteiras com erros              | `08-conta.spec.ts`                 | desktop, mobile                  |
| 9   | Preço/disponibilidade via Socket.IO no checkout         | `09-tempo-real-checkout.spec.ts`   | desktop, mobile                  |
| 10  | Eventos duplicados/antigos, desconexão, pedido pendente | `10-eventos.spec.ts`               | desktop, mobile                  |
| 11  | Teclado, foco de diálogos, validação                    | `11-teclado-e-formularios.spec.ts` | desktop, mobile                  |
| 12  | Skeletons, falha e nova tentativa                       | `12-skeletons.spec.ts`             | desktop, mobile                  |

Além da matriz: `00-infra` e `00-smoke` (build, rotas e mocks) e `19-a11y-axe` (axe e reflow em todas as rotas, nos três viewports).

## CI

`.github/workflows/ci.yml`:

- job `checks`: tipos, lint, formatação, cobertura, stories e E2E (sem `@visual`); publica `playwright-report/` e `coverage/` como artefato `relatorios`;
- job `visual`: regressão visual no container `mcr.microsoft.com/playwright:v<versão>-noble`; em falha, publica o diff (`visual-diff`). Ao atualizar o Playwright, troque a versão da imagem e regenere as baselines.
