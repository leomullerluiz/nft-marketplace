/**
 * SPEC-20 — regressão visual das telas obrigatórias (§9): Início, Detalhe,
 * Carrinho e Pagamento, em desktop e mobile. Baselines geradas no container
 * oficial do Playwright (`npm run test:visual:docker`).
 */
import { loginViaApi } from '../fixtures/auth';
import { addGuestCartItem, addUserCartItem } from '../fixtures/cart';
import { expect, test } from '../fixtures/test';
import { expectScreen, freezeClock } from './stable';

test.beforeEach(async ({ page }) => {
  await freezeClock(page);
});

test('início @visual', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('list', { name: 'Resultados do catálogo' })).toBeVisible();
  await expectScreen(page, 'inicio.png');
});

test('detalhe @visual', async ({ page }) => {
  await page.goto('/nft/emerald-ape-042');
  await expect(page.locator('#conteudo').getByRole('heading', { level: 1 })).toHaveText(
    'Emerald Ape #042',
  );
  // Carrossel de relacionados carregado (sem skeleton).
  await expect(page.getByRole('heading', { name: /^Mais desta coleção/ })).toBeVisible();
  await expectScreen(page, 'detalhe.png');
});

test('carrinho @visual', async ({ page }) => {
  await page.goto('/');
  await addGuestCartItem(page, { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
  await addGuestCartItem(page, { nftId: 'neon-vessel-552', editionId: '1-50', quantity: 1 });
  await page.goto('/carrinho');
  await expect(page.getByText('Neon Vessel #552').first()).toBeVisible();
  await expectScreen(page, 'carrinho.png');
});

test('pagamento @visual', async ({ page }) => {
  await page.goto('/');
  const auth = await loginViaApi(page, 'ana');
  await addUserCartItem(page, auth.session.token, {
    nftId: 'emerald-ape-042',
    editionId: '1-50',
    quantity: 2,
  });
  await page.goto('/checkout/pagamento');
  await expect(page.getByRole('radiogroup', { name: 'Carteira e rede' })).toBeVisible();
  await expect(page.getByText('2.396 ETH').first()).toBeVisible();
  await expectScreen(page, 'pagamento.png');
});
