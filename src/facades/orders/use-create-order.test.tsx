import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CreateOrderInput } from '@/contracts';
import { eth } from '@/lib/eth';
import { kurioMocks } from '@/mocks/control/api';
import { getDb } from '@/mocks/db/database';
import { activateScenario } from '@/mocks/scenarios/runtime';
import { api } from '@/services/api';
import { AppError } from '@/services/http';
import { loginAs } from '@/test/mock-auth';
import { renderHookWithProviders } from '@/test/render';
import { readAttempt } from './attempt-store';
import { ORDER_RETRY_DELAYS_MS, useCreateOrder } from './use-create-order';

async function setup() {
  const auth = await loginAs('ana');
  await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
  await api.wallets.connect('w-ana-primary', { network: 'ethereum' });
  const quote = await api.quotes.create({ network: 'ethereum', purpose: 'review' });
  const payload: CreateOrderInput = {
    quoteId: quote.id,
    quoteHash: quote.hash,
    walletId: 'w-ana-primary',
    network: 'ethereum',
    collector: { displayName: 'Ana Lima', username: 'ana', email: 'ana@kurio.dev' },
  };
  const utils = await renderHookWithProviders(() => useCreateOrder(), {
    session: { token: auth.session.token, user: auth.user },
  });
  return { ...utils, payload, auth };
}

const ordersInDb = () => getDb().orders.length;

afterEach(() => {
  vi.useRealTimers();
});

describe('useCreateOrder', () => {
  it('submit duplo e simultâneo → 1 requisição, mesmo pedido', async () => {
    const spy = vi.spyOn(api.orders, 'create');
    const { result, payload, auth } = await setup();
    let orders: unknown[] = [];
    await act(async () => {
      orders = await Promise.all([result.current.submit(payload), result.current.submit(payload)]);
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(orders[0]).toBe(orders[1]);
    expect(ordersInDb()).toBe(1);
    expect(readAttempt(auth.user.id)?.orderId).toBe((orders[0] as { id: string }).id);
    expect(result.current.phase).toBe('idle');
  });

  it('order-timeout: 1ª tentativa estoura; a 2ª, com a mesma chave, recupera o mesmo pedido', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const spy = vi.spyOn(api.orders, 'create');
    const { result, payload } = await setup();
    activateScenario('order-timeout');
    let done: Promise<unknown> = Promise.resolve();
    act(() => {
      done = result.current.submit(payload);
    });
    await waitFor(() => expect(ordersInDb()).toBe(1));
    await act(() => vi.advanceTimersByTimeAsync(8000));
    await waitFor(() => expect(result.current.phase).toBe('verifying'));
    await act(() => vi.advanceTimersByTimeAsync(ORDER_RETRY_DELAYS_MS[0]));
    const order = (await act(() => done)) as { id: string };
    // Mesmo pedido, no estado atual (o pagamento simulado pode já ter resolvido).
    expect(order.id).toBe(getDb().orders[0]!.order.id);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[0]![1]).toBe(spy.mock.calls[1]![1]);
    expect(ordersInDb()).toBe(1);
    expect(result.current.phase).toBe('idle');
  });

  it('sem resposta nas 3 retentativas: "failed"; tentar de novo usa a mesma chave', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result, payload } = await setup();
    const spy = vi
      .spyOn(api.orders, 'create')
      .mockRejectedValue(new AppError({ code: 'NETWORK_ERROR' }));
    let failure: AppError | null = null;
    act(() => {
      result.current.submit(payload).catch((error: AppError) => {
        failure = error;
      });
    });
    for (const wait of ORDER_RETRY_DELAYS_MS) await act(() => vi.advanceTimersByTimeAsync(wait));
    await waitFor(() => expect(result.current.phase).toBe('failed'));
    expect(failure).toMatchObject({ code: 'NETWORK_ERROR' });
    expect(spy).toHaveBeenCalledTimes(4);
    expect(new Set(spy.mock.calls.map((call) => call[1])).size).toBe(1);

    spy.mockRestore();
    let order: unknown = null;
    await act(async () => {
      order = await result.current.resume();
    });
    expect(order).toMatchObject({ status: 'pending' });
    expect(ordersInDb()).toBe(1);
  });

  it('QUOTE_OUTDATED: erro com a nova cotação, sem retentativa, tentativa descartada', async () => {
    const spy = vi.spyOn(api.orders, 'create');
    const { result, payload, auth } = await setup();
    kurioMocks.nft.update('emerald-ape-042', { price: eth('1.5') });
    let failure: AppError | null = null;
    await act(async () => {
      await result.current.submit(payload).catch((error: AppError) => {
        failure = error;
      });
    });
    expect(failure).toMatchObject({ code: 'QUOTE_OUTDATED' });
    expect((failure as AppError | null)?.details.quote).toMatchObject({
      items: [{ unitPrice: '1.5' }],
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(readAttempt(auth.user.id)).toBeNull();
    expect(ordersInDb()).toBe(0);
  });

  it('regressão: nova cotação aceita gera chave nova (nunca IDEMPOTENCY_CONFLICT)', async () => {
    const spy = vi.spyOn(api.orders, 'create');
    const { result, payload } = await setup();
    kurioMocks.nft.update('emerald-ape-042', { price: eth('1.5') });
    await act(async () => {
      await result.current.submit(payload).catch(() => undefined);
    });
    const fresh = await api.quotes.create({ network: 'ethereum', purpose: 'review' });
    let order: unknown = null;
    await act(async () => {
      order = await result.current.submit({ ...payload, quoteId: fresh.id, quoteHash: fresh.hash });
    });
    expect(order).toMatchObject({ status: 'pending', items: [{ unitPrice: '1.5' }] });
    expect(spy.mock.calls[0]![1]).not.toBe(spy.mock.calls[1]![1]);
    expect(ordersInDb()).toBe(1);
  });

  it('refresh com tentativa sem resposta: resume reenvia e recupera o pedido', async () => {
    const { result, payload, auth, unmount } = await setup();
    activateScenario('order-timeout');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    act(() => {
      void result.current.submit(payload).catch(() => undefined);
    });
    await waitFor(() => expect(ordersInDb()).toBe(1));
    unmount(); // "refresh" antes da resposta

    const again = await renderHookWithProviders(() => useCreateOrder(), {
      session: { token: auth.session.token, user: auth.user },
    });
    expect(again.result.current.hasPendingAttempt()).toBe(true);
    let order: unknown = null;
    await act(async () => {
      order = await again.result.current.resume();
    });
    expect(order).toMatchObject({ status: 'pending' });
    expect(ordersInDb()).toBe(1);
    expect(again.result.current.hasPendingAttempt()).toBe(false);
  });
});
