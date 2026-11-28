import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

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
            env: { VITE_ENABLE_MOCKS: 'false', VITE_MOCK_LATENCY: 'none' },
          },
        },
        // O projeto 'storybook' (addon-vitest, modo browser) entra na SPEC-03.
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
          // Bootstrap e rotas finas são cobertos pelos testes E2E (SPEC-08).
          'src/main.tsx',
          'src/routes/**',
          'src/mocks/browser.ts',
          // Devtools só existem em `vite dev`.
          'src/app/devtools.tsx',
        ],
        // Metas por pasta (SPEC-00 §5) são adicionadas conforme as pastas nascem.
        thresholds: { lines: 75, branches: 75 },
        reporter: ['text', 'html', 'json-summary'],
      },
    },
  }),
);
