/**
 * §9.12: carregamento lento com skeletons (catálogo, detalhe e resumo do
 * carrinho) e erro com "Tentar novamente".
 */
import { addGuestCartItem } from '../fixtures/cart';
import { expect, test } from '../fixtures/test';
import { CartPage, HomePage } from '../pages';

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

  test.describe('rede lenta: detalhe e carrinho', () => {
    test.use({ scenario: 'slow' });

    test('detalhe: skeleton do painel até o NFT chegar', async ({ page }) => {
      await page.clock.install();
      await page.goto('/nft/emerald-ape-042');
      const loading = page.locator('[aria-busy="true"]').filter({ hasText: 'Carregando NFT…' });
      await expect(loading).toBeVisible();
      await page.clock.fastForward('00:05');
      await expect(page.locator('#conteudo').getByRole('heading', { level: 1 })).toHaveText(
        'Emerald Ape #042',
      );
      await expect(loading).toHaveCount(0);
    });

    test('carrinho: skeleton das linhas e depois do resumo até a cotação chegar', async ({
      page,
    }) => {
      await page.goto('/');
      await addGuestCartItem(page);
      await page.clock.install();
      const cart = new CartPage(page);
      await cart.goto();
      await expect(page.getByText('Carregando carrinho…')).toBeAttached();
      await page.clock.fastForward('00:05');
      await cart.expectLines(1);
      await cart.openSummary();
      const summarySkeleton = cart
        .summary()
        .locator('[aria-busy="true"]')
        .filter({ hasText: 'Calculando valores…' });
      await expect(summarySkeleton).toBeAttached();
      await page.clock.fastForward('00:05');
      await cart.expectTotal('2.396 ETH');
      await expect(summarySkeleton).toHaveCount(0);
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
