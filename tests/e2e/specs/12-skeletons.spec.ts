/**
 * §9.12 (parte do catálogo): carregamento lento com skeletons e erro com
 * "Tentar novamente".
 */
import { expect, test } from '../fixtures/test';
import { HomePage } from '../pages';

test.describe('skeletons e erro do catálogo', () => {
  test.describe('rede lenta', () => {
    test.use({ scenario: 'slow' });

    test('mostra skeletons com aria-busy até a resposta chegar', async ({ page }) => {
      await page.clock.install();
      const home = new HomePage(page);
      await home.goto();
      const loading = page.locator('[aria-busy="true"]').filter({ hasText: 'Carregando NFTs…' });
      await expect(loading).toBeVisible();
      await expect(
        page.locator('[aria-busy="true"]').filter({ hasText: 'Carregando filtros…' }).first(),
      ).toBeAttached();
      await page.clock.fastForward('00:05');
      await home.expectResults();
      await expect(loading).toHaveCount(0);
    });
  });

  test.describe('erro no servidor', () => {
    test.use({ scenario: 'server-error' });

    test('erro com "Tentar novamente"; com o servidor de volta, a grade carrega', async ({
      page,
      mocks,
    }) => {
      const home = new HomePage(page);
      await home.goto();
      const error = page
        .getByRole('alert')
        .filter({ hasText: 'Não foi possível carregar os NFTs' });
      await expect(error).toBeVisible({ timeout: 10_000 });
      await mocks.setScenario('default');
      await error.getByRole('button', { name: 'Tentar novamente' }).click();
      await home.expectResults();
    });
  });
});
