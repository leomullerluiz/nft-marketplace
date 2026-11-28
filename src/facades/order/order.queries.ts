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

/**
 * Para o loader de `/pedidos/:orderId`: o pedido, ou `null` se não existir
 * (ou não for do usuário) — a rota mostra o 404 específico.
 */
export async function ensureOrderDetail(
  queryClient: QueryClient,
  userId: string,
  id: string,
): Promise<Order | null> {
  try {
    return await queryClient.ensureQueryData(orderQueries.detail(userId, id));
  } catch (error) {
    if (error instanceof AppError && error.code === 'ORDER_NOT_FOUND') return null;
    throw error;
  }
}
