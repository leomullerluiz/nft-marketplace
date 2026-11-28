import {
  CartSchema,
  type AddCartItemInput,
  type Cart,
  type CouponInput,
  type MergeCartInput,
  type UpdateCartItemInput,
} from '@/contracts';
import { http, parseResponse } from '../http';

const toCart = (context: string) => (r: { data: unknown }) =>
  parseResponse(CartSchema, r.data, context);

/** Toda mutation responde com o carrinho atualizado (a facade grava direto no cache). */
export const cartService = {
  get: (signal?: AbortSignal): Promise<Cart> =>
    http.get('/cart', { signal }).then(toCart('GET /cart')),

  addItem: (input: AddCartItemInput): Promise<Cart> =>
    http.post('/cart/items', input).then(toCart('POST /cart/items')),

  updateItem: (itemId: string, input: UpdateCartItemInput): Promise<Cart> =>
    http
      .patch(`/cart/items/${encodeURIComponent(itemId)}`, input)
      .then(toCart('PATCH /cart/items/:id')),

  removeItem: (itemId: string): Promise<Cart> =>
    http.delete(`/cart/items/${encodeURIComponent(itemId)}`).then(toCart('DELETE /cart/items/:id')),

  applyCoupon: (input: CouponInput): Promise<Cart> =>
    http.put('/cart/coupon', input).then(toCart('PUT /cart/coupon')),

  removeCoupon: (): Promise<Cart> =>
    http.delete('/cart/coupon').then(toCart('DELETE /cart/coupon')),

  /** Ao autenticar: junta o carrinho do visitante ao do usuário. */
  merge: (input: MergeCartInput): Promise<Cart> =>
    http.post('/cart/merge', input).then(toCart('POST /cart/merge')),
};
