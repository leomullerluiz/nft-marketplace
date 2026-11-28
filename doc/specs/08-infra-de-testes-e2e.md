# SPEC-08 — Infra de testes E2E (Playwright)

> Depende de: 06, 07 · Desbloqueia: testes E2E de todas as features

## Objetivo

Preparar o Playwright para rodar contra o build de demonstração com MSW, com estado isolado por teste, controle de cenário, relógio e eventos de socket, nos viewports exigidos, gerando relatório HTML e traces de falhas (§9).

## Configuração (`playwright.config.ts`)

```ts
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['html', { open: 'never', outputFolder: 'playwright-report' }], ['list']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    reducedMotion: 'reduce',
  },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{testFilePath}/{arg}{ext}',
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'chromium-mobile',  use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'chromium-tablet',  use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } }, grep: /@responsive/ },
  ],
  webServer: {
    command: 'npm run build:test && npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
```

Adicionar script `build:test` (`vite build --mode test`), que usa `.env.test` (mocks ligados, painel desligado, latência fixa 50ms).

## Estrutura

```text
tests/e2e/
  fixtures/
    test.ts            test estendido com fixtures abaixo
    mocks.ts           MocksController (fala com window.__kurioMocks)
    auth.ts            loginAs('ana' | 'bruno') via UI ou via API de controle
    users.ts           credenciais fictícias (as mesmas do README)
  pages/               page objects: home, nft-detail, cart, checkout, order, auth, profile, wallets
  specs/               um arquivo por cenário do §9 (01-catalogo.spec.ts … 12-skeletons.spec.ts)
  visual/              regressão visual (SPEC-20)
  __screenshots__/     baselines versionadas
```

## Fixtures

```ts
export const test = base.extend<{ mocks: MocksController; scenario: string | string[] }>({
  scenario: ['default', { option: true }],
  page: async ({ page, scenario }, use) => {
    // Estado isolado: antes de qualquer script do app, define cenário e pede reset.
    await page.addInitScript(([s]) => {
      localStorage.clear(); sessionStorage.clear();
      localStorage.setItem('kurio:mock-scenario', JSON.stringify(s));
      localStorage.setItem('kurio:mock-reset-on-boot', '1');
    }, [scenario]);
    await use(page);
  },
  mocks: async ({ page }, use) => use(new MocksController(page)),
});
```

`MocksController` (tudo via `page.evaluate` no `window.__kurioMocks`, ou seja, passando pelo MSW e pelo servidor socket simulado):

```ts
class MocksController {
  ready(): Promise<void>;
  setScenario(name: string | string[]): Promise<void>;
  updateNft(id: string, patch: { price?: string; editions?: { id: string; available: number }[] }): Promise<void>;
  resolveOrder(id: string, outcome: 'confirmed' | 'rejected'): Promise<void>;
  expireSession(): Promise<void>;
  dropSocket(): Promise<void>;
  setSocketOffline(v: boolean): Promise<void>;
  replayLastEvent(type?: string): Promise<void>;
  emitStaleEvent(resourceId: string): Promise<void>;
  state(): Promise<MockDbSnapshot>;     // para verificar resultado das operações (ex.: só 1 pedido criado)
}
```

Regras para os testes:

- **Isolamento**: cada teste começa com `reset` + cenário próprio (via `test.use({ scenario: 'slow' })`). Nenhum teste depende de outro.
- **Relógio**: cenários sensíveis a tempo (expiração de sessão, expiração de cotação, pedido pendente, debounce de busca) usam `page.clock.install()` antes do `goto` e `page.clock.runFor()`/`fastForward()`.
- **Latência**: `.env.test` usa latência fixa; testes de skeleton usam cenário `slow` com relógio controlado.
- **Eventos**: sempre disparados por `mocks.updateNft()` etc., que alteram o banco e emitem pelo servidor socket do MSW, chegando ao `socket.io-client` real.
- **Asserções na interface e no resultado**: verificar o que o usuário vê (`getByRole`, `toHaveText`) e, quando relevante, o estado do mock (`mocks.state()`: número de pedidos, itens do carrinho).
- **Seletores**: `getByRole`/`getByLabel` primeiro; `data-testid` só quando não há papel acessível.
- **Tags**: `@desktop`, `@mobile` para testes de layout específico; `@visual` para regressão; `@responsive` para o projeto tablet.

## Page objects

Representam telas, não componentes, e expõem ações de negócio:

```ts
class CartPage {
  constructor(private page: Page) {}
  goto() { return this.page.goto('/carrinho'); }
  row(name: string) { return this.page.getByRole('row', { name: new RegExp(name) }); }
  async setQuantity(name: string, qty: number) { /* usa o stepper com teclado */ }
  async applyCoupon(code: string) { /* … */ }
  summary() { return { subtotal: …, discount: …, fee: …, total: … }; }
}
```

## CI

Workflow `.github/workflows/ci.yml` (opcional, recomendado): `npm ci` → `typecheck` → `lint` → `test:coverage` → `test:stories` → `npx playwright install --with-deps chromium` → `test:e2e` → upload de `playwright-report/` e `coverage/` como artefatos. Os testes `@visual` rodam no container oficial do Playwright para estabilidade de fontes (SPEC-20).

## Entregáveis desta spec

1. Configuração, fixtures, `MocksController` e page objects base.
2. Primeiro teste real: `00-smoke.spec.ts` — abre `/`, vê o `<h1>` do hero, acessa uma rota inexistente e vê o 404; passa nos dois projetos.
3. Os testes do §9 são escritos dentro de cada spec de feature (09–18), usando esta infra; a matriz completa fica na SPEC-20.

## Testes unitários

- Não se aplica a esta spec além de manter o `MocksController` tipado com a mesma interface de `src/mocks/control/api.ts` (importar o tipo, não duplicar).

## Notas de implementação (28/11/2026)

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Reset por teste | O init script só prepara a aba no primeiro carregamento (marca `__e2e-booted` no `sessionStorage`) | `addInitScript` roda a cada navegação: sem a marca, todo refresh resetava o banco e não dava para testar persistência |
| Persistência do banco simulado | Grava o pendente em `pagehide`/`visibilitychange` (`persistOnPageExit`) | Refresh logo após uma mutação perdia a alteração ainda no debounce (achado pelo teste de infra) |
| `MocksController` | `page.evaluate` direto em `window.__kurioMocks`, tipos importados de `src/mocks/control/api.ts`; `ready()` antes de cada chamada | Sem duplicar a interface; chamadas antes do MSW assumir falhariam |
| Login | `loginViaApi` (API simulada pela página + `localStorage['kurio:session']`, contrato da SPEC-09) e `loginViaUi` (formulário da SPEC-09) | Testes de outras features não dependem da tela de login |
| Projetos | Desktop ignora `@mobile`, mobile ignora `@desktop`, tablet só `@responsive` | Tags da spec aplicadas pela config |
| Servidor | `vite preview --strictPort`; `BASE_URL` externo desliga o `webServer` | Porta ocupada não troca silenciosamente; mesmo teste roda contra o deploy |
| Testes de infra | `00-infra.spec.ts`: cenário por teste, refresh sem reset, reset, evento de socket, login por API, relógio, guard | A infra é testada como qualquer código; `--repeat-each 3` em paralelo: 60/60 |
| CI | `.github/workflows/ci.yml` sem os testes `@visual` | Os visuais rodam no container oficial (SPEC-20) |

## Critérios de aceite

- [ ] `npm run test:e2e` sobe o build de teste e roda o smoke nos projetos desktop e mobile.
- [ ] Relatório HTML gerado e traces anexados em falhas.
- [ ] Testes independentes: rodar um teste isolado (`-g`) ou em paralelo dá o mesmo resultado.
