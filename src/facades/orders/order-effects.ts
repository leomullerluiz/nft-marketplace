import type { QueryClient } from '@tanstack/react-query';
import { TERMINAL_ORDER_STATUSES, type Order } from '@/contracts';
import { announce } from '@/lib/announce';
import { removeCheckoutDraft } from '../checkout/checkout-draft';
import { rootKeys } from '../shared/keys';
import { clearAttempt, readAttempt } from './attempt-store';

/** Transições já tratadas (por QueryClient): evento e consulta REST não repetem efeitos. */
const handled = new WeakMap<QueryClient, Set<string>>();

export const ORDER_ANNOUNCEMENTS = {
  confirmed: 'Pagamento confirmado. Seus NFTs estão na sua carteira.',
  rejected: (reason: string | null) =>
    `Pagamento recusado${reason ? `: ${reason}` : ''}. Seus itens continuam no carrinho.`,
} as const;

/**
 * Pedido terminal (vindo do servidor: `order.updated` ou `GET /orders/:id`):
 * - confirmado: o carrinho é recarregado (o servidor tirou o que foi comprado)
 *   e o rascunho do pagamento sai;
 * - em ambos: a tentativa deste pedido sai (recomeçar gera outra compra).
 * `announce`: só quando a pessoa acompanhou a mudança (estava pendente).
 */
export function finalizeOrder(
  queryClient: QueryClient,
  userId: string,
  order: Pick<Order, 'id' | 'status' | 'failureReason'>,
  options: { announce: boolean },
): void {
  if (!TERMINAL_ORDER_STATUSES.has(order.status)) return;
  const done = handled.get(queryClient) ?? new Set<string>();
  handled.set(queryClient, done);
  const key = `${userId}:${order.id}:${order.status}`;
  if (done.has(key)) return;
  done.add(key);

  if (readAttempt(userId)?.orderId === order.id) clearAttempt(userId);
  if (order.status === 'confirmed') {
    removeCheckoutDraft(userId);
    void queryClient.invalidateQueries({ queryKey: rootKeys.cartOf(`user:${userId}`) });
  }
  if (options.announce) {
    announce(
      order.status === 'confirmed'
        ? ORDER_ANNOUNCEMENTS.confirmed
        : ORDER_ANNOUNCEMENTS.rejected(order.failureReason),
    );
  }
}
