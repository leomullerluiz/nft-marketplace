import type { AddCartItemInput, Cart } from '@/contracts';
import { env } from '@/lib/env';
import { api } from '@/services/api';

/** Stories de página: esvazia o carrinho de visitante desta aba e adiciona os itens dados. */
export async function fillCart(items: AddCartItemInput[]): Promise<void> {
  const cart = await api.cart.get();
  for (const item of cart.items) await api.cart.removeItem(item.id);
  if (cart.coupon) await api.cart.removeCoupon();
  for (const item of items) await api.cart.addItem(item);
}

/**
 * Stories de páginas privadas: carrinho do usuário (`ana`/`bruno`) com os
 * itens dados. Usa um login próprio (o loader `loginAs` cria a sessão da story).
 */
export async function fillUserCart(
  user: 'ana' | 'bruno',
  items: AddCartItemInput[],
): Promise<void> {
  const auth = await api.auth.login({ email: `${user}@kurio.dev`, password: 'Kurio@2026' });
  const headers = {
    Authorization: `Bearer ${auth.session.token}`,
    'Content-Type': 'application/json',
  };
  const base = env.VITE_API_BASE_URL;
  const cart = (await (await fetch(`${base}/cart`, { headers })).json()) as Cart;
  for (const item of cart.items) {
    await fetch(`${base}/cart/items/${item.id}`, { method: 'DELETE', headers });
  }
  if (cart.coupon) await fetch(`${base}/cart/coupon`, { method: 'DELETE', headers });
  for (const item of items) {
    await fetch(`${base}/cart/items`, { method: 'POST', headers, body: JSON.stringify(item) });
  }
}
