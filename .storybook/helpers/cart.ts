import type { AddCartItemInput } from '@/contracts';
import { api } from '@/services/api';

/** Stories de página: esvazia o carrinho de visitante desta aba e adiciona os itens dados. */
export async function fillCart(items: AddCartItemInput[]): Promise<void> {
  const cart = await api.cart.get();
  for (const item of cart.items) await api.cart.removeItem(item.id);
  if (cart.coupon) await api.cart.removeCoupon();
  for (const item of items) await api.cart.addItem(item);
}
