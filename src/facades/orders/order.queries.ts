import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { Order } from '@/contracts';
import { api } from '@/services/api';
import { AppError } from '@/services/http';
import { rootKeys } from '../shared/keys';

export const orderKeys = {
  all: (userId: string) => [...rootKeys.privateOf(userId), 'orders'] as const,
  detail: (userId: string, id: string) =>
    [...rootKeys.privateOf(userId), 'orders', 'detail', id] as const,
};

export const orderQueries = {
  detail: (userId: string, id: string) =>
    queryOptions({
      queryKey: orderKeys.detail(userId, id),
      queryFn: ({ signal }) => api.orders.getById(id, signal),
      staleTime: 0,
    }),
};

export type OrderLoad =
  { status: 'ok'; order: Order } | { status: 'not-found' } | { status: 'forbidden' };

/**
 * Para o loader de `/pedidos/:orderId`: o pedido, ou o motivo de não poder
 * mostrá-lo (inexistente ou de outra conta), cada um com a sua mensagem.
 */
export async function loadOrder(
  queryClient: QueryClient,
  userId: string,
  id: string,
): Promise<OrderLoad> {
  try {
    return {
      status: 'ok',
      order: await queryClient.ensureQueryData(orderQueries.detail(userId, id)),
    };
  } catch (error) {
    if (error instanceof AppError && error.code === 'ORDER_NOT_FOUND')
      return { status: 'not-found' };
    if (error instanceof AppError && error.code === 'FORBIDDEN') return { status: 'forbidden' };
    throw error;
  }
}
