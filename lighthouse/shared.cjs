/**
 * Base dos perfis do Lighthouse CI (SPEC-21): build de demonstração (o mesmo
 * do deploy, com MSW, imagens e fontes reais), 2 páginas, 3 medições cada.
 */
const PORT = process.env.LH_PORT ?? '4173';
const BASE = `http://localhost:${PORT}`;

const URLS = [`${BASE}/`, `${BASE}/nft/emerald-ape-042`];

const ASSERTIONS = {
  'categories:performance': ['warn', { minScore: 0.9, aggregationMethod: 'median-run' }],
  'categories:accessibility': ['error', { minScore: 0.95, aggregationMethod: 'median-run' }],
  'categories:best-practices': ['error', { minScore: 0.95, aggregationMethod: 'median-run' }],
  'categories:seo': ['error', { minScore: 0.9, aggregationMethod: 'median-run' }],
};

/** `profile`: `mobile` (preset padrão: Moto G Power, 4G lento, CPU 4x) ou `desktop`. */
function config(profile, settings) {
  return {
    ci: {
      collect: {
        // `npm run lighthouse` já faz o build; aqui só o servidor de preview.
        startServerCommand: `npx vite preview --port ${PORT} --strictPort`,
        startServerReadyPattern: 'Local',
        url: URLS,
        numberOfRuns: 3,
        settings: {
          onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
          ...settings,
        },
      },
      assert: { assertions: ASSERTIONS },
      upload: { target: 'filesystem', outputDir: `reports/lighthouse/latest/${profile}` },
    },
  };
}

module.exports = { config };
