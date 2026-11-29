import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const BASE_URL = process.env.BASE_URL ?? `http://localhost:${PORT}`;
/**
 * Regressão visual (`@visual`) só com `VISUAL=1` (scripts `test:visual*`): as
 * baselines são geradas no container Linux oficial do Playwright e não batem
 * com a renderização do macOS; o `npm run test:e2e` comum as deixa de fora.
 */
const VISUAL = Boolean(process.env.VISUAL);
const skip = (tags: string[]) => new RegExp(tags.join('|'));

/**
 * E2E contra o build de teste (`.env.test`: MSW ligado, painel desligado,
 * latência fixa). Com `BASE_URL` apontando para outro endereço (ex.: deploy),
 * nenhum servidor local é iniciado.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['html', { open: 'never', outputFolder: 'playwright-report' }], ['list']],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    reducedMotion: 'reduce',
    // O MSW roda num Service Worker: precisa estar liberado (padrão do Playwright).
    serviceWorkers: 'allow',
  },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{testFilePath}/{arg}{ext}',
  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      grepInvert: skip(VISUAL ? ['@mobile'] : ['@mobile', '@visual']),
    },
    {
      name: 'chromium-mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
      grepInvert: skip(VISUAL ? ['@desktop'] : ['@desktop', '@visual']),
    },
    {
      name: 'chromium-tablet',
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } },
      grep: /@responsive/,
    },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: `npm run build:test && npx vite preview --port ${PORT} --strictPort`,
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
});
