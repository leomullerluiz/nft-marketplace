import type { QueryClient } from '@tanstack/react-query';
import { TERMINAL_ORDER_STATUSES, type Order, type OrderUpdatedEvent } from '@/contracts';
import type { RealtimeClient } from '@/realtime';
import { finalizeOrder } from './order-effects';
import { orderKeys } from './order.queries';

/**
 * `order.updated` do próprio usuário: aplica o novo status se a versão for
 * maior e o pedido ainda não for terminal (confirmado e recusado não mudam).
 * Sem o pedido em cache, só marca para buscar de novo.
 */
export function applyOrderUpdated(
  queryClient: QueryClient,
  userId: string,
  event: OrderUpdatedEvent,
): void {
  if (event.audience.userId !== userId) return;
  const queryKey = orderKeys.detail(userId, event.resource.id);
  const cached = queryClient.getQueryData<Order>(queryKey);
  if (!cached) {
    void queryClient.invalidateQueries({ queryKey: orderKeys.all(userId) });
  } else {
    if (cached.version >= event.version || TERMINAL_ORDER_STATUSES.has(cached.status)) return;
    queryClient.setQueryData<Order>(queryKey, {
      ...cached,
      status: event.data.status,
      version: event.version,
      txHash: event.data.txHash,
      failureReason: event.data.failureReason,
      updatedAt: event.occurredAt,
    });
  }
  finalizeOrder(
    queryClient,
    userId,
    { id: event.resource.id, status: event.data.status, failureReason: event.data.failureReason },
    { announce: Boolean(cached) },
  );
}

/** Registrado uma vez no `RealtimeProvider`. */
export function registerOrderEffects(
  client: RealtimeClient,
  queryClient: QueryClient,
  getUserId: () => string | null,
): () => void {
  return client.subscribe('order.updated', (event) => {
    const userId = getUserId();
    if (userId) applyOrderUpdated(queryClient, userId, event);
  });
}
