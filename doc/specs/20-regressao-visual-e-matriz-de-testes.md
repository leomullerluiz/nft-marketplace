# SPEC-20 — Regressão visual e matriz de testes

> Depende de: 08–19 · Desbloqueia: 22

## Objetivo

Fechar a cobertura de testes: regressão visual com baselines versionadas das telas exigidas (§9), conferência dos 12 cenários E2E e das metas de cobertura unitária.

## Regressão visual

Telas obrigatórias: Início, Detalhe, Carrinho, Pagamento. Recomendado incluir: Login (dialog), Recibo confirmado, Perfil, Carteiras, 404.

```ts
// tests/e2e/visual/home.visual.spec.ts
test('@visual início', async ({ page, mocks }) => {
  await page.clock.install({ time: new Date('2026-07-29T12:00:00-03:00') });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page).toHaveScreenshot('home.png', {
    fullPage: true,
    mask: [page.getByTestId('mock-panel')],
  });
});
```

Regras de estabilidade:

- Cenário `default` com `VITE_MOCK_LATENCY=fixed` e semente fixa; relógio instalado (datas fixas no recibo).
- Fontes locais e `document.fonts.ready`; `animations: 'disabled'`; `reducedMotion: 'reduce'`; carrossel no slide 1.
- Imagens com `width/height` e aguardadas (`img.decode()`) antes do screenshot.
- Baselines geradas e comparadas **no container oficial do Playwright** (`mcr.microsoft.com/playwright:<versão do lockfile>`) para evitar diferença de renderização macOS × Linux. Script: `npm run test:visual:docker` / `test:visual:update:docker`.
- Baselines em `tests/e2e/__screenshots__/{projeto}/…`, versionadas no git; projetos `chromium-desktop` e `chromium-mobile`.
- Atualização de baseline só em PR que muda visual intencionalmente, com o diff revisado.

## Matriz dos 12 cenários do §9

| # | Cenário | Arquivo | Specs |
| --- | --- | --- | --- |
| 1 | Busca, filtros, ordenação, paginação, histórico | `01-catalogo.spec.ts` | 10 |
| 2 | Acesso direto ao detalhe e inexistente | `02-detalhe.spec.ts` | 11 |
| 3 | Cadastro, login, expiração, logout, troca de usuário | `03-sessao.spec.ts` | 09 |
| 4 | Favoritos com falha e recuperação | `04-favoritos.spec.ts` | 12 |
| 5 | Carrinho, quantidades, remoção, cupom, refresh/login | `05-carrinho.spec.ts` | 13 |
| 6 | Compra completa até o recibo | `06-compra-completa.spec.ts` | 17, 18 |
| 7 | Falha de pagamento, clique repetido, timeout | `07-falhas-pagamento.spec.ts` | 18 |
| 8 | Perfil, avatar, senha, carteiras com erros | `08-conta.spec.ts` | 14, 15 |
| 9 | Preço/disponibilidade via Socket.IO no checkout | `09-tempo-real-checkout.spec.ts` | 16, 17 |
| 10 | Eventos duplicados/antigos, desconexão, pedido pendente | `10-eventos.spec.ts` | 16, 18 |
| 11 | Teclado, foco de diálogos, validação | `11-teclado-e-formularios.spec.ts` | 19 |
| 12 | Skeletons, falha e nova tentativa | `12-skeletons.spec.ts` | 10, 11, 13 |

Fluxos principais (1, 2, 5, 6, 9) rodam em `chromium-desktop` e `chromium-mobile`. Itens 12: completar com detalhe (`slow` → skeleton do painel) e resumo do carrinho (`slow` → skeleton do `OrderSummary`).

## Matriz de testes unitários

| Pasta | Principais arquivos | Meta |
| --- | --- | --- |
| `lib/` | `eth`, `format`, `address`, `safe-redirect`, `storage` | ≥ 90% |
| `contracts/` | schemas + fixtures | ≥ 90% |
| `realtime/` | `dedupe`, `version-guard`, `event-router`, `socket-client` | ≥ 90% |
| `mocks/db`, `mocks/scenarios` | `pricing`, `carts`, `idempotency`, `checkout`, `password`, `runtime` | ≥ 85% |
| `services/` | `errors`, `interceptors`, serviços | ≥ 80% |
| `facades/` | uma suíte por facade + `*.events` | ≥ 80% |
| `components/marketplace` | componentes com lógica | ≥ 70% |
| Stories | todas via `test:stories` | 100% renderizam |

Configurar thresholds por pasta em `vitest.config.ts` (`coverage.thresholds['src/lib/**']` etc.).

## Entregáveis

- Specs visuais e baselines.
- `tests/README.md` com: como rodar cada suíte, como atualizar baselines, como depurar com trace (`npx playwright show-trace`), mapa da matriz acima.
- Relatórios: `playwright-report/` (HTML) e `coverage/` gerados no CI como artefatos.

## Critérios de aceite

- [ ] 12 cenários implementados e passando nos dois projetos.
- [ ] Baselines versionadas de Início, Detalhe, Carrinho e Pagamento (desktop e mobile).
- [ ] `npm run test:coverage` passa com os thresholds por pasta.
