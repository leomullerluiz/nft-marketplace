import { test as base, expect } from '@playwright/test';
import { MocksController } from './mocks';

/** Marca (fora do prefixo `kurio:`) de que o teste já preparou esta aba. */
const BOOTED_KEY = '__e2e-booted';

export interface E2EFixtures {
  /** Cenário(s) de mock do teste: `test.use({ scenario: 'slow' })`. */
  scenario: string | string[];
  mocks: MocksController;
}

/**
 * `test` com estado isolado: no primeiro carregamento da aba, antes de
 * qualquer script do app, limpa o storage, grava o cenário e pede reset do
 * banco simulado. Recarregar a página NÃO reseta (refresh mantém o estado,
 * como para o usuário), porque a marca fica no `sessionStorage` da aba.
 */
export const test = base.extend<E2EFixtures>({
  scenario: ['default', { option: true }],

  page: async ({ page, scenario }, use) => {
    await page.addInitScript(
      ({ selection, bootedKey }) => {
        if (sessionStorage.getItem(bootedKey)) return;
        localStorage.clear();
        sessionStorage.clear();
        localStorage.setItem('kurio:mock-scenario', JSON.stringify(selection));
        localStorage.setItem('kurio:mock-reset-on-boot', '1');
        sessionStorage.setItem(bootedKey, '1');
      },
      { selection: Array.isArray(scenario) ? scenario : [scenario], bootedKey: BOOTED_KEY },
    );
    await use(page);
  },

  mocks: async ({ page }, use) => {
    await use(new MocksController(page));
  },
});

export { expect };
