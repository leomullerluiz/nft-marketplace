# SPEC-01 — Fundação e migração da stack

> Depende de: — · Desbloqueia: todas

## Objetivo

Transformar o template de dashboard em uma base limpa para o marketplace, com a stack obrigatória instalada, TypeScript estrito e scripts exigidos pelo enunciado (§2, §12).

## Situação atual

| Item | Hoje | Alvo |
| --- | --- | --- |
| Roteamento | `react-router-dom` 6 | `@tanstack/react-router` + `@tanstack/router-plugin` (file-based) |
| HTTP | `fetch` em `fetchApi` | `axios` |
| Tema | `next-themes` + toggle claro/escuro | Só escuro, sem provider |
| Telas | Dashboard, Analytics, Users, Settings | Removidas |
| TS | `strict: false`, `noImplicitAny: false`, `strictNullChecks: false` | `strict: true` |
| Lockfiles | `bun.lockb` e `package-lock.json` | Só `package-lock.json` |
| Build | `lovable-tagger` no dev | Removido |
| Toasts | `toaster` (Radix) + `sonner` | Só `sonner` |

## Escopo

### Remover

- `src/pages/{Dashboard,Analytics,Users,Settings,Index}.tsx`, `src/components/dashboard/`, `src/components/theme/`, `src/App.css`.
- `src/components/ui/{chart,calendar,input-otp,command,context-menu,menubar,navigation-menu,resizable,hover-card,toast,toaster,use-toast}.tsx` e `src/hooks/use-toast.ts` (não usados no Figma).
- Dependências: `react-router-dom`, `next-themes`, `recharts`, `react-day-picker`, `input-otp`, `cmdk`, `react-resizable-panels`, `lovable-tagger`, `@radix-ui/react-{toast,context-menu,menubar,navigation-menu,hover-card}`.
- `bun.lockb`.

### Adicionar

| Pacote | Tipo | Uso |
| --- | --- | --- |
| `@tanstack/react-router`, `@tanstack/router-plugin` | dep / dev | Rotas file-based com search params tipados |
| `@tanstack/react-router-devtools`, `@tanstack/react-query-devtools` | dev | Devtools (só em dev) |
| `axios` | dep | Cliente HTTP |
| `socket.io-client` | dep | Tempo real |
| `msw`, `@mswjs/socket.io-binding` | dep* | Mocks REST e Socket.IO (*dep porque o build de demonstração inclui os mocks) |
| `@fontsource/roboto-mono` | dep | Fonte local (300, 400, 500, 700) |
| `@playwright/test` | dev | E2E e regressão visual |
| `vitest`, `@vitest/coverage-v8`, `@vitest/browser` + `playwright` (provider) | dev | Testes unitários e cobertura; modo browser para as stories |
| `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom` | dev | Testes de componentes e hooks |
| `vitest-axe` | dev | Asserções de acessibilidade em testes unitários |
| `@lhci/cli` | dev | Lighthouse CI |
| `storybook` + `@storybook/react-vite` + addons, `msw-storybook-addon` | dev | SPEC-03 |
| `prettier`, `prettier-plugin-tailwindcss` | dev | Formatação |

Manter: `@tanstack/react-query`, `zod`, `react-hook-form`, `@hookform/resolvers`, `embla-carousel-react`, `sonner`, `vaul`, `lucide-react`, Radix restantes.

Use as versões estáveis mais recentes e registre as versões exatas no `package-lock.json`. MSW precisa ser ≥ 2.6 (interceptação de WebSocket).

### Configuração

**`tsconfig.app.json`**: `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`, `noUncheckedIndexedAccess: true`. Remover os overrides frouxos de `tsconfig.json`.

**`vite.config.ts`**:

```ts
plugins: [
  TanStackRouterVite({ target: 'react', autoCodeSplitting: true }), // antes do react()
  react(),
],
build: { sourcemap: true, target: 'es2022' },
```

**`.env` (versionados, sem segredos)**:

| Arquivo | Conteúdo |
| --- | --- |
| `.env.example` | todas as variáveis documentadas |
| `.env.development` | `VITE_ENABLE_MOCKS=true`, `VITE_MOCK_SCENARIO=default`, `VITE_ENABLE_MOCK_PANEL=true` |
| `.env.demo` | mesmo do dev, usado no deploy e no Lighthouse; `VITE_ENABLE_MOCK_PANEL=true` |
| `.env.test` | mocks ligados, painel desligado, `VITE_MOCK_LATENCY=fixed` |

| Variável | Default | Descrição |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | Base do Axios |
| `VITE_SOCKET_URL` | `wss://realtime.kurio.mock` | URL do Socket.IO (interceptada pelo MSW) |
| `VITE_HTTP_TIMEOUT_MS` | `8000` | Timeout do Axios |
| `VITE_ENABLE_MOCKS` | `true` | Liga MSW (REST + socket) |
| `VITE_MOCK_SCENARIO` | `default` | Cenário inicial |
| `VITE_MOCK_SEED` | `42` | Semente do PRNG de latência |
| `VITE_MOCK_LATENCY` | `variable` | `variable` \| `fixed` \| `none` |
| `VITE_ENABLE_MOCK_PANEL` | `false` | Painel flutuante de cenários |

Tipar as variáveis em `src/vite-env.d.ts` (`interface ImportMetaEnv`) e ler através de `src/lib/env.ts` validado com zod (falha cedo se faltar algo).

**`package.json` scripts** (exigidos em §12):

```json
{
  "dev": "vite",
  "build": "tsc -b && vite build",
  "build:demo": "tsc -b && vite build --mode demo",
  "build:test": "vite build --mode test",
  "preview": "vite preview --port 4173",
  "typecheck": "tsc -b --noEmit",
  "lint": "eslint .",
  "format": "prettier --write .",
  "storybook": "storybook dev -p 6006",
  "build-storybook": "storybook build",
  "test": "vitest",
  "test:unit": "vitest run --project unit",
  "test:stories": "vitest run --project storybook",
  "test:coverage": "vitest run --project unit --coverage",
  "test:e2e": "playwright test",
  "test:e2e:ui": "playwright test --ui",
  "test:visual": "playwright test --grep @visual",
  "test:visual:update": "playwright test --grep @visual --update-snapshots",
  "test:visual:docker": "docker run --rm -v $PWD:/work -w /work mcr.microsoft.com/playwright:<versão-do-lockfile> npx playwright test --grep @visual",
  "lighthouse": "node scripts/lighthouse.mjs",
  "msw:init": "msw init public --save"
}
```

Renomear o pacote para `kurio-nft-marketplace`. Registrar `engines.node` (>= 20) e um `.nvmrc`.

**`index.html`**: `lang="pt-BR"`, `<title>Kurio — Marketplace de NFTs</title>`, meta description, `theme-color #140D0A`, favicon Kurio.

**`.gitignore`**: adicionar `playwright-report/`, `test-results/`, `storybook-static/`, `.lighthouseci/`, mantendo `reports/lighthouse/` versionado.

### Testes unitários (infra)

`vitest.config.ts` com dois projetos (a partir do `vite.config.ts`, herdando alias `@`):

```ts
export default defineConfig({
  test: {
    projects: [
      {
        extends: './vite.config.ts',
        test: {
          name: 'unit',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          setupFiles: ['src/test/setup.ts'],
          restoreMocks: true,
          env: { VITE_ENABLE_MOCKS: 'false', VITE_MOCK_LATENCY: 'none' },
        },
      },
      // projeto 'storybook' é adicionado na SPEC-03 (addon-vitest, modo browser)
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.stories.tsx', 'src/routeTree.gen.ts', 'src/components/ui/**', 'src/test/**'],
      thresholds: { lines: 75, branches: 75 /* metas por pasta na SPEC-00 */ },
      reporter: ['text', 'html', 'json-summary'],
    },
  },
});
```

`src/test/setup.ts`: importa `@testing-library/jest-dom/vitest` e `vitest-axe/extend-expect`, limpa `localStorage`/`sessionStorage` após cada teste, faz polyfill de `matchMedia`, `ResizeObserver` e `IntersectionObserver` (Radix e Embla precisam). O servidor MSW de Node entra na SPEC-06.

Criar um teste de fumaça (`src/lib/utils.test.ts` para `cn`) para validar o pipeline.

### Bootstrap mínimo

`src/main.tsx` passa a ser:

```ts
async function bootstrap() {
  if (env.VITE_ENABLE_MOCKS) {
    const { startMocks } = await import('./mocks/browser'); // import dinâmico, chunk separado
    await startMocks();
  }
  createRoot(document.getElementById('root')!).render(<AppProviders />);
}
bootstrap();
```

Nesta spec `startMocks` pode ser um stub vazio; a SPEC-06 o implementa.

## Notas de implementação (28/11/2026)

Divergências entre o texto acima e o que foi implementado:

| Tema | Decisão | Motivo |
| --- | --- | --- |
| `msw` | Fixado em `^2.15` (o `latest` já é 3.x) | `@mswjs/socket.io-binding@0.2.0` exige `msw@^2.10.2` |
| `zod` | Atualizado para 4.x, com `@hookform/resolvers` 7 e `react-hook-form` 7.92 | Alerta de segurança alto no zod < 4.6.6. Nas specs seguintes, usar a API do zod 4 (`z.url()`, `z.uuid()`, `z.iso.datetime()`, `z.prettifyError`) |
| `vite` | 8.x | Versão estável atual; compatível com router-plugin, Vitest 5 e plugin-react |
| Plugin React | `@vitejs/plugin-react` no lugar de `-swc` | O Vite 8 compila com Oxc e recomenda o plugin padrão quando não há plugins SWC |
| Plugin do router | `tanstackRouter()` | `TanStackRouterVite` virou alias legado |
| `typescript` | 5.9 | O `typescript-eslint` aceita TS < 6.1; `baseUrl` removido (depreciado) e `paths` mantido |
| `eslint-plugin-react-hooks` | 7.x | Inclui a regra `set-state-in-effect`; a exceção no `carousel.tsx` está comentada (sincronização com o Embla), e o vazamento do listener `reInit` foi corrigido |
| `@tailwindcss/typography` | Removido | Não era usado e trazia dependência vulnerável |
| `vitest-axe` | Matcher registrado manualmente (`src/test/vitest-axe.d.ts`) | A versão 0.1.0 tipa no namespace global `Vi`, que o Vitest atual não usa |
| Removidos além da lista | `components/ui/sidebar.tsx`, `hooks/use-mobile.tsx` | Dependiam do tema/tokens do dashboard; o `AccountSidebar` é próprio (SPEC-07) |
| Scripts adiados | `storybook`, `build-storybook`, `test:stories` (SPEC-03); `lighthouse` (SPEC-21); `test:visual:docker` (SPEC-20) | Ainda não há ferramenta/arquivo para rodá-los |
| Storybook e `@vitest/browser` | Instalados na SPEC-03 | Evitar configuração pela metade |
| Devtools | Isolados em `src/app/devtools.tsx`, fora do bundle de produção e da cobertura | Código só de `vite dev` |
| Fronteiras de camada (SPEC-00) | Já ativas no `eslint.config.js` | Mais barato instalar antes das pastas existirem |
| `routeTree.gen.ts` | Versionado | Necessário para `tsc -b` em checkout limpo |

## Critérios de aceite

- [ ] `npm ci && npm run dev` sobe uma página em branco com fundo `#140D0A` e sem erros no console.
- [ ] `npm run typecheck`, `npm run lint` e `npm run build` passam com `strict: true`.
- [ ] Nenhuma referência a `react-router-dom`, `next-themes`, `fetchApi` ou páginas do dashboard.
- [ ] Só existe `package-lock.json`.
- [ ] `.env.example` lista todas as variáveis com descrição.
- [ ] `npm run test:unit` e `npm run test:coverage` rodam (teste de fumaça verde, relatório HTML em `coverage/`).
