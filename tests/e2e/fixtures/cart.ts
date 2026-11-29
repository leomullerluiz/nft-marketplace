import type { Page } from '@playwright/test';
import { CART_TOKEN_STORAGE_KEY } from '@/services/http/session-bridge';

/**
 * Item no carrinho de visitante pela API simulada (com o `X-Cart-Token` da
 * aba), para testes cujo foco não é o carrinho. Exige o app já aberto.
 */
export async function addGuestCartItem(
  page: Page,
  item = { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 },
): Promise<void> {
  await page.waitForFunction(() => window.__kurioMocks !== undefined);
  await page.evaluate(() => window.__kurioMocks!.ready);
  await page.waitForFunction((key) => localStorage.getItem(key) !== null, CART_TOKEN_STORAGE_KEY);
  await page.evaluate(
    async ({ body, key }) => {
      const response = await window.fetch('/api/cart/items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Cart-Token': localStorage.getItem(key) ?? '',
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(`Carrinho falhou: HTTP ${response.status}`);
    },
    { body: item, key: CART_TOKEN_STORAGE_KEY },
  );
}

/** Item no carrinho do usuário logado (`Authorization` com o token da sessão). */
export async function addUserCartItem(
  page: Page,
  token: string,
  item = { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 },
): Promise<void> {
  await page.evaluate(
    async ({ body, token: bearer }) => {
      const response = await window.fetch('/api/cart/items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${bearer}`,
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(`Carrinho falhou: HTTP ${response.status}`);
    },
    { body: item, token },
  );
}
