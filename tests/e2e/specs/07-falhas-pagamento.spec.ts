/**
 * SPEC-18 — falhas no pagamento (§9.7): recusa, clique repetido, timeout com
 * retentativa e refresh antes da resposta. Nenhum caso cria pedido duplicado.
 */
import { anaAtCheckout, CHECKOUT_NFT } from '../fixtures/checkout';
import { expect, test } from '../fixtures/test';
import { OrderPage } from '../pages';

test.describe('falhas no pagamento', () => {
  test.describe('pagamento recusado', () => {
    test.use({ scenario: 'payment-rejected' });

    test('tela de recusa; itens continuam no carrinho; "Tentar novamente" volta ao pagamento @desktop', async ({
      page,
      mocks,
    }) => {
      await page.clock.install();
      const checkout = await anaAtCheckout(page);
      await checkout.connect();
      await checkout.openReview();
      await checkout.confirmButton().click();
      const order = new OrderPage(page);
      await expect(order.pending()).toBeVisible();

      await page.clock.fastForward('00:04');
      await expect(order.rejected()).toBeVisible();
      await expect(order.rejected()).toContainText('Saldo insuficiente na carteira');
      await expect(order.rejected()).toContainText('Seus itens continuam no carrinho');
      const state = await mocks.state();
      expect(state.carts.find((entry) => entry.owner === 'user:u-ana')?.lines).toEqual([
        expect.objectContaining({ nftId: CHECKOUT_NFT, quantity: 1 }),
      ]);

      await order.rejected().getByRole('button', { name: 'Tentar novamente' }).click();
      await expect(page).toHaveURL('/checkout/pagamento');
      await expect(checkout.wallets()).toBeVisible();
    });
  });

  test('clique duplo/triplo em "Confirmar compra" → 1 pedido @desktop', async ({ page, mocks }) => {
    const checkout = await anaAtCheckout(page);
    await checkout.connect();
    await checkout.openReview();
    await checkout.confirmButton().click({ clickCount: 3 });
    await expect(page).toHaveURL(/\/pedidos\/order-\d+$/);
    expect((await mocks.state()).orders).toHaveLength(1);
  });

  test.describe('resposta que não chega', () => {
    test.use({ scenario: 'order-timeout' });

    test('"Verificando seu pedido…" e o mesmo pedido recuperado @desktop', async ({
      page,
      mocks,
    }) => {
      await page.clock.install();
      const checkout = await anaAtCheckout(page);
      await checkout.connect();
      await checkout.openReview();
      await checkout.confirmButton().click();
      await expect.poll(async () => (await mocks.state()).orders.length).toBe(1);

      await page.clock.fastForward('00:08');
      await expect(checkout.review().getByText('Verificando seu pedido…')).toBeVisible();
      await page.clock.fastForward('00:01');
      await expect(page).toHaveURL(/\/pedidos\/order-\d+$/);
      const state = await mocks.state();
      expect(state.orders).toHaveLength(1);
      expect(page.url()).toContain(state.orders[0]!.order.id);
    });

    test('refresh antes da resposta: ao voltar, o mesmo pedido é recuperado', async ({
      page,
      mocks,
    }) => {
      await page.clock.install();
      const checkout = await anaAtCheckout(page);
      await checkout.connect();
      await checkout.openReview();
      await checkout.confirmButton().click();
      await expect.poll(async () => (await mocks.state()).orders.length).toBe(1);

      await page.reload();
      // O servidor simulado esquece no refresh que já segurou a 1ª resposta:
      // o reenvio também fica sem resposta, estoura e a retentativa recupera.
      await expect(
        page.getByRole('status').filter({ hasText: 'Verificando seu pedido…' }),
      ).toBeVisible();
      await page.clock.fastForward('00:08');
      await page.clock.fastForward('00:01');
      await expect(page).toHaveURL(/\/pedidos\/order-\d+$/);
      // O relógio adiantado pode já ter resolvido o pagamento simulado.
      const order = new OrderPage(page);
      await expect(order.pending().or(order.confirmed())).toBeVisible();
      const state = await mocks.state();
      expect(state.orders).toHaveLength(1);
      expect(page.url()).toContain(state.orders[0]!.order.id);
    });
  });
});
