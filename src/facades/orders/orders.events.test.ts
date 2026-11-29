import { describe, expect, it, vi } from 'vitest';
import type { Order } from '@/contracts';
import * as announceModule from '@/lib/announce';
import { sampleOrder, sampleOrderUpdatedEvent } from '@/test/contract-samples';
import { createTestQueryClient } from '@/test/query-client';
import { checkoutDraftKey } from '../checkout/checkout-draft';
import { rootKeys } from '../shared/keys';
import { prepareAttempt, readAttempt, saveAttempt } from './attempt-store';
import { ORDER_ANNOUNCEMENTS } from './order-effects';
import { orderKeys } from './order.queries';
import { applyOrderUpdated } from './orders.events';

const USER = 'u-ana';
const key = orderKeys.detail(USER, 'order-1');

const confirmedEvent = (version = 2) =>
  sampleOrderUpdatedEvent({
    version,
    data: { status: 'confirmed', txHash: `0x${'a'.repeat(64)}`, failureReason: null },
  });

function setup() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(
    key,
    sampleOrder({ id: 'order-1', status: 'pending', version: 1, txHash: null }),
  );
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const announce = vi.spyOn(announceModule, 'announce').mockImplementation(() => {});
  return { queryClient, invalidate, announce };
}

describe('applyOrderUpdated', () => {
  it('confirmado: aplica, invalida o carrinho, limpa tentativa e rascunho e anuncia uma vez', () => {
    const { queryClient, invalidate, announce } = setup();
    const attempt = prepareAttempt(USER, {
      quoteId: 'quote-1',
      quoteHash: 'qh_12345678',
      walletId: 'w-ana-primary',
      network: 'ethereum',
      collector: { displayName: 'Ana Lima', username: 'ana', email: 'ana@kurio.dev' },
    });
    saveAttempt(USER, { ...attempt, orderId: 'order-1' });
    sessionStorage.setItem(checkoutDraftKey(USER), '{}');

    applyOrderUpdated(queryClient, USER, confirmedEvent());
    expect(queryClient.getQueryData<Order>(key)).toMatchObject({ status: 'confirmed', version: 2 });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: rootKeys.cartOf('user:u-ana') });
    expect(readAttempt(USER)).toBeNull();
    expect(sessionStorage.getItem(checkoutDraftKey(USER))).toBeNull();
    expect(announce).toHaveBeenCalledWith(ORDER_ANNOUNCEMENTS.confirmed);

    // Reenvio do mesmo evento: nada muda nem é anunciado de novo.
    applyOrderUpdated(queryClient, USER, confirmedEvent());
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('terminal: evento "pending" de versão menor (ou maior) depois de confirmado é ignorado', () => {
    const { queryClient } = setup();
    applyOrderUpdated(queryClient, USER, confirmedEvent(2));
    applyOrderUpdated(
      queryClient,
      USER,
      sampleOrderUpdatedEvent({
        version: 1,
        data: { status: 'pending', txHash: null, failureReason: null },
      }),
    );
    applyOrderUpdated(
      queryClient,
      USER,
      sampleOrderUpdatedEvent({
        version: 3,
        data: { status: 'rejected', txHash: null, failureReason: 'X' },
      }),
    );
    expect(queryClient.getQueryData<Order>(key)).toMatchObject({ status: 'confirmed', version: 2 });
  });

  it('evento de outro usuário é ignorado', () => {
    const { queryClient, invalidate } = setup();
    applyOrderUpdated(
      queryClient,
      USER,
      sampleOrderUpdatedEvent({
        version: 2,
        audience: { scope: 'user', userId: 'u-bruno' },
        data: { status: 'confirmed', txHash: `0x${'a'.repeat(64)}`, failureReason: null },
      }),
    );
    expect(queryClient.getQueryData<Order>(key)).toMatchObject({ status: 'pending' });
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('recusado: motivo anunciado; carrinho intacto', () => {
    const { queryClient, invalidate, announce } = setup();
    applyOrderUpdated(
      queryClient,
      USER,
      sampleOrderUpdatedEvent({
        version: 2,
        data: { status: 'rejected', txHash: null, failureReason: 'Saldo insuficiente na carteira' },
      }),
    );
    expect(queryClient.getQueryData<Order>(key)).toMatchObject({
      status: 'rejected',
      failureReason: 'Saldo insuficiente na carteira',
    });
    expect(invalidate).not.toHaveBeenCalled();
    expect(announce).toHaveBeenCalledWith(
      ORDER_ANNOUNCEMENTS.rejected('Saldo insuficiente na carteira'),
    );
  });

  it('sem o pedido em cache: só marca os pedidos para buscar de novo', () => {
    const queryClient = createTestQueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyOrderUpdated(queryClient, USER, sampleOrderUpdatedEvent({ version: 1 }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: orderKeys.all(USER) });
  });
});
