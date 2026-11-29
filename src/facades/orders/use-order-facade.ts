import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { TERMINAL_ORDER_STATUSES, type Order, type OrderStatus } from '@/contracts';
import { useSessionUserId } from '../cart/use-cart-scope';
import { toFacadeState, type Facade } from '../shared/view-state';
import { finalizeOrder } from './order-effects';
import { orderQueries } from './order.queries';

/** Consulta de segurança enquanto pendente (o evento normalmente chega antes). */
export const ORDER_POLL_MS = 5000;

export interface OrderFacade extends Facade<Order> {
  status: OrderStatus | undefined;
  isTerminal: boolean;
}

/**
 * Pedido acompanhado na tela: `order.updated` atualiza o cache; enquanto
 * pendente, consulta a cada 5s. "Confirmado" só quando o servidor disser.
 */
export function useOrderFacade(orderId: string): OrderFacade {
  const queryClient = useQueryClient();
  const userId = useSessionUserId() ?? 'visitante';
  const result = useQuery({
    ...orderQueries.detail(userId, orderId),
    refetchInterval: (query) => (query.state.data?.status === 'pending' ? ORDER_POLL_MS : false),
  });
  const order = result.data;
  const status = order?.status;

  // Mudança vista pela consulta REST (ex.: socket fora): mesmos efeitos do evento.
  const previous = useRef<OrderStatus | undefined>(undefined);
  useEffect(() => {
    const before = previous.current;
    previous.current = status;
    if (!order || !status || !TERMINAL_ORDER_STATUSES.has(status)) return;
    finalizeOrder(queryClient, userId, order, { announce: before === 'pending' });
  }, [status, order, queryClient, userId]);

  return {
    ...toFacadeState(result),
    status,
    isTerminal: status !== undefined && TERMINAL_ORDER_STATUSES.has(status),
  };
}
