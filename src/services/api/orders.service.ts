import {
  IDEMPOTENCY_KEY_HEADER,
  IDEMPOTENT_REPLAYED_HEADER,
  OrderListSchema,
  OrderSchema,
  type CreateOrderInput,
  type Order,
  type OrderStatus,
} from '@/contracts';
import { http, parseResponse } from '../http';

export interface CreateOrderResult {
  order: Order;
  /** true quando a mesma tentativa (mesma chave) já tinha criado este pedido. */
  replayed: boolean;
}

export const ordersService = {
  /**
   * Criação idempotente: repetir com a mesma chave e o mesmo corpo devolve o
   * mesmo pedido; mesma chave com corpo diferente → 409 IDEMPOTENCY_CONFLICT.
   */
  create: (
    input: CreateOrderInput,
    idempotencyKey: string,
    options: { signal?: AbortSignal } = {},
  ): Promise<CreateOrderResult> =>
    http
      .post('/orders', input, {
        headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey },
        signal: options.signal,
      })
      .then((r) => ({
        order: parseResponse(OrderSchema, r.data, 'POST /orders'),
        replayed: String(r.headers[IDEMPOTENT_REPLAYED_HEADER.toLowerCase()]) === 'true',
      })),

  getById: (id: string, signal?: AbortSignal): Promise<Order> =>
    http
      .get(`/orders/${encodeURIComponent(id)}`, { signal })
      .then((r) => parseResponse(OrderSchema, r.data, 'GET /orders/:id')),

  list: (filter: { status?: OrderStatus } = {}, signal?: AbortSignal): Promise<Order[]> =>
    http
      .get('/orders', { params: filter, signal })
      .then((r) => parseResponse(OrderListSchema, r.data, 'GET /orders')),
};
