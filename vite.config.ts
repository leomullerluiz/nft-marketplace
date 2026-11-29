import { fileURLToPath } from 'node:url';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig, type Plugin } from 'vite';

/**
 * Injeta `<link rel="preload">` para os woff2 da Roboto Mono nos pesos usados
 * acima da dobra. Os nomes têm hash no build, por isso não dá para fixá-los no
 * index.html.
 */
function preloadFonts(weights: number[]): Plugin {
  let base = '/';
  const pattern = new RegExp(`roboto-mono-latin-(${weights.join('|')})-normal-[\\w-]+\\.woff2$`);
  return {
    name: 'kurio:preload-fonts',
    apply: 'build',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        return Object.keys(ctx.bundle ?? {})
          .filter((file) => pattern.test(file))
          .sort()
          .map((file) => ({
            tag: 'link',
            attrs: {
              rel: 'preload',
              as: 'font',
              type: 'font/woff2',
              href: `${base}${file}`,
              crossorigin: '',
            },
            injectTo: 'head' as const,
          }));
      },
    },
  };
}

/**
 * Builds com mocks (demo, testes): `<link rel="modulepreload">` do chunk do
 * MSW, que baixa junto com o bundle principal em vez de só depois dele
 * executar (o `import()` do main.tsx). Sem mocks, nada é injetado (SPEC-21).
 */
function preloadMocks(): Plugin {
  let base = '/';
  let enabled = true;
  return {
    name: 'kurio:preload-mocks',
    apply: 'build',
    configResolved(config) {
      base = config.base;
      enabled = config.env.VITE_ENABLE_MOCKS !== 'false';
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        if (!enabled) return [];
        return Object.values(ctx.bundle ?? {})
          .filter(
            (chunk) =>
              chunk.type === 'chunk' && chunk.facadeModuleId?.endsWith('/src/mocks/browser.ts'),
          )
          .map((chunk) => ({
            tag: 'link',
            attrs: { rel: 'modulepreload', href: `${base}${chunk.fileName}`, crossorigin: '' },
            injectTo: 'head' as const,
          }));
      },
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  server: {
    host: '::',
    port: 8080,
  },
  plugins: [
    // O plugin do router precisa vir antes do plugin do React.
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    preloadFonts([400, 700]),
    preloadMocks(),
    // `npm run analyze`: mapa do bundle (tamanhos gzip) em reports/bundle/ (SPEC-21).
    ...(process.env.ANALYZE
      ? [
          visualizer({
            filename:
              process.env.ANALYZE === 'json'
                ? 'reports/bundle/stats.json'
                : 'reports/bundle/stats.html',
            template: process.env.ANALYZE === 'json' ? 'raw-data' : 'treemap',
            gzipSize: true,
            brotliSize: true,
          }),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Só o tough-cookie (dentro do MSW) usa; ver src/mocks/vendor/tldts-lite.ts.
      tldts: fileURLToPath(new URL('./src/mocks/vendor/tldts-lite.ts', import.meta.url)),
    },
  },
  build: {
    sourcemap: true,
    target: 'es2022',
  },
});
