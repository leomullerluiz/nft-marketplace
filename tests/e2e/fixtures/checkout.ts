import { expect, type Page } from '@playwright/test';
import { CheckoutPage } from '../pages/checkout-page';
import { loginViaApi } from './auth';
import { addUserCartItem } from './cart';

export const CHECKOUT_NFT = 'emerald-ape-042';

/** Ana logada, com itens no carrinho, na tela de pagamento. */
export async function anaAtCheckout(
  page: Page,
  item = { nftId: CHECKOUT_NFT, editionId: '1-50', quantity: 1 },
): Promise<CheckoutPage> {
  await page.goto('/');
  const auth = await loginViaApi(page, 'ana');
  await addUserCartItem(page, auth.session.token, item);
  const checkout = new CheckoutPage(page);
  await checkout.goto();
  await expect(checkout.wallets()).toBeVisible();
  return checkout;
}

/** Ana conecta, revisa e confirma: devolve o id do pedido (na tela do pedido). */
export async function anaPlacesOrder(page: Page): Promise<string> {
  const checkout = await anaAtCheckout(page);
  await checkout.connect();
  await checkout.openReview();
  await checkout.confirmButton().click();
  await expect(page).toHaveURL(/\/pedidos\/order-\d+$/);
  return page.url().split('/').at(-1)!;
}
