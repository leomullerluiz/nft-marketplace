/**
 * Smoke (`@smoke`): o essencial funcionando, local ou no deploy. Checklist
 * pós-deploy (SPEC-22):
 *   BASE_URL=https://<deploy> npx playwright test --project=chromium-desktop -g @smoke
 */
import { loginViaApi } from '../fixtures/auth';
import { addUserCartItem } from '../fixtures/cart';
import { anaPlacesOrder } from '../fixtures/checkout';
import { expect, test } from '../fixtures/test';
import { AuthPage, CartPage, HomePage, NftDetailPage, NotFoundPage, OrderPage } from '../pages';

test.describe('smoke', () => {
  test('abre a Início com o título do hero @smoke', async ({ page }) => {
    const home = new HomePage(page);
    await home.goto();
    await home.expectHeading('Seja dono do futuro da arte digital');
    await expect(page).toHaveTitle('Kurio — Marketplace de NFTs');
    await home.expectResults();
  });

  test('rota inexistente mostra o 404 com volta ao início @smoke', async ({ page }) => {
    const notFound = new NotFoundPage(page);
    await notFound.goto('/rota-que-nao-existe');
    await notFound.expectHeading('Página não encontrada');
    await page.reload();
    await notFound.expectHeading('Página não encontrada');
    await notFound.backToHome();
    await expect(page).toHaveURL('/');
    await notFound.expectHeading('Seja dono do futuro da arte digital');
  });

  test('acesso direto e refresh: detalhe, carrinho e pagamento (pede login) @smoke', async ({
    page,
  }) => {
    const detail = new NftDetailPage(page);
    await detail.goto('emerald-ape-042');
    await detail.expectHeading('Emerald Ape #042');
    await page.reload();
    await detail.expectHeading('Emerald Ape #042');

    const cart = new CartPage(page);
    await cart.goto();
    await cart.expectHeading('Carrinho de NFTs');
    await page.reload();
    await cart.expectHeading('Carrinho de NFTs');

    await page.goto('/checkout/pagamento');
    await expect(page).toHaveURL('/entrar?redirect=%2Fcheckout%2Fpagamento');
    await expect(new AuthPage(page).dialog()).toBeVisible();
  });

  test('evento de preço chega pelo socket ao detalhe aberto @smoke', async ({ page, mocks }) => {
    const detail = new NftDetailPage(page);
    await detail.goto('emerald-ape-042');
    await detail.expectHeading('Emerald Ape #042');
    // O mesmo controle do painel "Mocks": altera o banco e emite `nft.updated`.
    await mocks.updateNft('emerald-ape-042', { price: '1.31' });
    await expect(page.getByRole('region', { name: 'Atualizações em tempo real' })).toContainText(
      'O preço de Emerald Ape #042 mudou de 1.19 para 1.31 ETH.',
    );
  });

  test('compra completa até o recibo confirmado @smoke', async ({ page, mocks }) => {
    const orderId = await anaPlacesOrder(page);
    const order = new OrderPage(page);
    await expect(order.pending()).toBeVisible();
    await mocks.resolveOrder(orderId, 'confirmed');
    await order.expectConfirmed();
    await page.reload();
    await order.expectConfirmed();
  });

  test('login de teste e carrinho da conta @smoke', async ({ page }) => {
    await page.goto('/');
    const auth = await loginViaApi(page, 'ana');
    expect(auth.user.email).toBe('ana@kurio.dev');
    await addUserCartItem(page, auth.session.token);
    const cart = new CartPage(page);
    await cart.goto();
    await cart.expectLines(1);
  });

  test('Storybook publicado junto do deploy @smoke', async ({ page }) => {
    test.skip(
      !process.env.BASE_URL,
      'Só no deploy (o build local de teste não inclui o Storybook).',
    );
    await page.goto('/storybook/');
    await expect(page).toHaveTitle(/Storybook/);
  });
});
