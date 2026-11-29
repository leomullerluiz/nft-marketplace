/**
 * SPEC-18 — compra completa (§9.6): catálogo → detalhe → carrinho → login →
 * pagamento → revisão → pedido pendente → confirmado pela simulação. O recibo
 * repete a cotação, é um snapshot e o carrinho perde só o que foi comprado.
 */
import type { Locator } from '@playwright/test';
import { expect, test } from '../fixtures/test';
import { AuthPage, CartPage, CheckoutPage, HomePage, NftDetailPage, OrderPage } from '../pages';

/** Valor como aparece na tela (a versão falada, com vírgula, é só para leitores de tela). */
const visible = (amount: Locator) => amount.locator('[aria-hidden="true"]');

test('compra completa até o recibo confirmado', async ({ page, mocks, isMobile }) => {
  await page.clock.install();
  const home = new HomePage(page);
  await home.goto();
  await home.openNft('Emerald Ape #042');

  const detail = new NftDetailPage(page);
  await detail.selectEdition('1/50');
  await detail.addToCartButton().filter({ visible: true }).click();
  // O item chegou ao carrinho de visitante (no mobile, o detalhe não mostra o link do carrinho).
  await expect
    .poll(async () =>
      // Carrinho de visitante (o do bruno, nas fixtures, também tem 1 linha).
      (await mocks.state()).carts.some(
        (entry) => entry.owner.startsWith('guest:') && entry.lines.length === 1,
      ),
    )
    .toBe(true);

  const cart = new CartPage(page);
  await cart.goto();
  await cart.checkout();
  // Visitante: login e volta para o pagamento com o carrinho.
  await expect(page).toHaveURL(/\/entrar\?redirect=%2Fcheckout%2Fpagamento/);
  await new AuthPage(page).login('ana');
  await expect(page).toHaveURL('/checkout/pagamento');

  const checkout = new CheckoutPage(page);
  await checkout.connect();
  const review = await checkout.openReview();
  const reviewed = {
    line: await review.getByRole('list', { name: 'Itens do pedido' }).innerText(),
    fee: await visible(
      review.locator('dt', { hasText: 'Taxa de rede' }).locator('+ dd'),
    ).innerText(),
    total: await visible(review.locator('dt', { hasText: /^Total$/ }).locator('+ dd')).innerText(),
  };
  expect(reviewed.total).toBe('1.206 ETH');
  await checkout.confirmButton().click();

  const order = new OrderPage(page);
  await expect(page).toHaveURL(/\/pedidos\/order-\d+$/);
  await expect(order.pending()).toBeVisible();
  // Nada de "confirmado" antes da simulação responder.
  await expect(order.confirmed()).toHaveCount(0);

  await page.clock.fastForward('00:04');
  const receipt = await order.expectConfirmed();
  // Desktop: recibo em diálogo sobre a página; mobile: o recibo é a página.
  if (!isMobile) {
    await expect(page.getByRole('dialog', { name: /^Pedido KUR-\d+ confirmado$/ })).toBeVisible();
  }
  await expect(receipt.getByRole('table')).toContainText('Emerald Ape #042 (x 1)');
  await expect(receipt.getByRole('table')).toContainText('1/50');
  await expect(
    visible(receipt.locator('dt', { hasText: 'Taxa de rede' }).locator('+ dd')),
  ).toHaveText(reviewed.fee);
  await expect(
    visible(
      receipt
        .locator('dt', { hasText: /^Total$/ })
        .locator('+ dd')
        .last(),
    ),
  ).toHaveText(reviewed.total);

  // Carrinho sem os itens comprados (no banco; na tela, ao final).
  const state = await mocks.state();
  expect(state.orders).toHaveLength(1);
  expect(state.carts.find((entry) => entry.owner === 'user:u-ana')?.lines ?? []).toEqual([]);

  // Refresh mantém o recibo; mudança de preço depois não o altera.
  await page.reload();
  const again = await order.expectConfirmed();
  await mocks.updateNft('emerald-ape-042', { price: '9.99' });
  await page.reload();
  const reloaded = await order.expectConfirmed();
  await expect(
    visible(
      reloaded
        .locator('dt', { hasText: /^Total$/ })
        .locator('+ dd')
        .last(),
    ),
  ).toHaveText(reviewed.total);
  await expect(again).not.toContainText('9.99');

  // "Ver no Etherscan": transação simulada, sem link externo.
  await receipt.getByRole('button', { name: 'Ver no Etherscan' }).click();
  await expect(page.getByRole('dialog', { name: 'Transação simulada' })).toContainText(
    'não há registro desta transação',
  );

  await cart.goto();
  await expect(page.getByText('Seu carrinho está vazio')).toBeVisible();
});
