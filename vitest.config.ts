import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

const storybookConfigDir = fileURLToPath(new URL('./.storybook', import.meta.url));

/**
 * Pré-otimizadas antes do primeiro teste. Sem isso, o Vite descobre estas
 * dependências no meio do run (checkout limpo, CI), recarrega a página e as
 * stories falham. Ao usar uma dependência nova em stories, inclua aqui.
 */
const storybookOptimizedDeps = [
  'react',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
  'react-dom',
  'react-dom/client',
  '@tanstack/react-query',
  '@tanstack/react-router',
  'axios',
  'msw',
  'msw/browser',
  'msw-storybook-addon/csf3',
  '@mswjs/socket.io-binding',
  'zod',
  'react-hook-form',
  '@hookform/resolvers/zod',
  'class-variance-authority',
  'clsx',
  'tailwind-merge',
  'lucide-react',
  'sonner',
  'embla-carousel-react',
  'vaul',
  '@radix-ui/react-avatar',
  '@radix-ui/react-checkbox',
  '@radix-ui/react-dialog',
  '@radix-ui/react-dropdown-menu',
  '@radix-ui/react-label',
  '@radix-ui/react-radio-group',
  '@radix-ui/react-select',
  '@radix-ui/react-separator',
  '@radix-ui/react-slider',
  '@radix-ui/react-slot',
  '@radix-ui/react-tabs',
  '@radix-ui/react-toggle',
  '@radix-ui/react-toggle-group',
  '@radix-ui/react-tooltip',
];

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: 'unit',
            environment: 'jsdom',
            include: ['src/**/*.test.{ts,tsx}'],
            setupFiles: ['src/test/setup.ts'],
            restoreMocks: true,
            // Por padrão o Vitest esvazia CSS (inclusive `?raw`); tokens.test.ts lê o index.css.
            css: { include: [/src\/index\.css/] },
            env: {
              VITE_ENABLE_MOCKS: 'false',
              VITE_MOCK_LATENCY: 'none',
              VITE_ENABLE_REALTIME: 'false',
            },
          },
        },
        {
          // Cada story vira um teste: render sem erro + `play` + checagem a11y (axe).
          // Roda em Chromium real (Playwright), com o preview e o MSW do Storybook.
          extends: true,
          plugins: [storybookTest({ configDir: storybookConfigDir })],
          optimizeDeps: { include: storybookOptimizedDeps },
          test: {
            name: 'storybook',
            browser: {
              enabled: true,
              headless: true,
              provider: playwright(),
              instances: [{ browser: 'chromium' }],
            },
          },
        },
      ],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: [
          'src/**/*.stories.tsx',
          'src/**/*.test.{ts,tsx}',
          'src/routeTree.gen.ts',
          'src/vite-env.d.ts',
          'src/components/ui/**',
          'src/test/**',
          'src/stories/**',
          // Bootstrap e rotas finas são cobertos pelos testes E2E (SPEC-08).
          'src/main.tsx',
          'src/routes/**',
          'src/mocks/browser.ts',
          'src/mocks/devtools/mount.tsx',
          // Devtools só existem em `vite dev`.
          'src/app/devtools.tsx',
        ],
        // Metas por pasta (SPEC-00 §5, matriz da SPEC-20). `npm run test:coverage` falha abaixo delas.
        thresholds: {
          lines: 75,
          branches: 75,
          'src/lib/**': { lines: 90, branches: 90 },
          'src/contracts/**': { lines: 90, branches: 90 },
          'src/realtime/**': { lines: 90, branches: 90 },
          'src/components/marketplace/**': { lines: 70, branches: 70 },
          'src/services/**': { lines: 80, branches: 80 },
          'src/facades/**': { lines: 80, branches: 80 },
          'src/mocks/db/**': { lines: 85, branches: 85 },
          'src/mocks/scenarios/**': { lines: 85, branches: 85 },
        },
        reporter: ['text', 'html', 'json-summary'],
      },
    },
  }),
);
