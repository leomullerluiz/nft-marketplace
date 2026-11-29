import { act, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as notifyModule from '@/lib/notify';
import { api } from '@/services/api';
import { server } from '@/test/msw-server';
import { renderHookWithProviders } from '@/test/render';
import { QUANTITY_DEBOUNCE_MS, useCartFacade } from './use-cart-facade';

const EMERALD_50 = { nftId: 'emerald-ape-042', editionId: '1-50' as const };

async function setup() {
  const utils = await renderHookWithProviders(() => useCartFacade());
  await waitFor(() => expect(utils.result.current.view).not.toBe('loading'));
  return utils;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('useCartFacade', () => {
  it('adicionar grava o carrinho da resposta, sem refetch', async () => {
    const { result } = await setup();
    expect(result.current.view).toBe('empty');
    const get = vi.spyOn(api.cart, 'get');
    await act(() => result.current.addItem({ ...EMERALD_50, quantity: 2 }));
    await waitFor(() => expect(result.current.itemCount).toBe(2));
    expect(result.current.data?.version).toBeGreaterThan(0);
    expect(get).not.toHaveBeenCalled();
    get.mockRestore();
  });

  it('3 cliques rápidos → um único PATCH com a quantidade final', async () => {
    await api.cart.addItem({ ...EMERALD_50, quantity: 1 });
    const { result } = await setup();
    const itemId = result.current.data!.items[0]!.id;
    const update = vi.spyOn(api.cart, 'updateItem');
    vi.useFakeTimers({ shouldAdvanceTime: true });

    act(() => {
      void result.current.updateQuantity(itemId, 2);
    });
    act(() => {
      void result.current.updateQuantity(itemId, 3);
    });
    act(() => {
      void result.current.updateQuantity(itemId, 2);
    });
    // Otimista: a tela já mostra o último valor.
    expect(result.current.data?.items[0]?.quantity).toBe(2);
    expect(result.current.pending.update[itemId]).toBe(true);
    expect(update).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(QUANTITY_DEBOUNCE_MS));
    vi.useRealTimers();
    await waitFor(() => expect(result.current.pending.update[itemId]).toBeUndefined());
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(itemId, { quantity: 2 });
    update.mockRestore();
  });

  it('409 no PATCH → volta à quantidade anterior e avisa o disponível', async () => {
    await api.cart.addItem({ ...EMERALD_50, quantity: 1 });
    server.use(
      http.patch('*/cart/items/:id', () =>
        HttpResponse.json(
          {
            error: {
              code: 'AVAILABILITY_CONFLICT',
              message: 'Estoque mudou',
              retryable: false,
              details: { available: 1 },
            },
          },
          { status: 409 },
        ),
      ),
    );
    const error = vi.spyOn(notifyModule.notify, 'error');
    const { result } = await setup();
    const itemId = result.current.data!.items[0]!.id;
    await act(() => result.current.updateQuantity(itemId, 3));
    expect(result.current.data?.items[0]?.quantity).toBe(1);
    expect(error).toHaveBeenCalledWith(
      'Estoque mudou: você pode levar no máximo 1 desta edição.',
      expect.anything(),
    );
    error.mockRestore();
  });

  it('remover e desfazer restaura a linha', async () => {
    await api.cart.addItem({ ...EMERALD_50, quantity: 2 });
    const success = vi.spyOn(notifyModule.notify, 'success');
    const { result } = await setup();
    const itemId = result.current.data!.items[0]!.id;
    await act(() => result.current.removeItem(itemId));
    expect(result.current.view).toBe('empty');
    expect(success).toHaveBeenCalledWith(
      'Removido do carrinho',
      expect.objectContaining({
        duration: 5000,
        action: expect.objectContaining({ label: 'Desfazer' }),
      }),
    );
    await act(() => result.current.undoRemove());
    expect(result.current.data?.items).toEqual([
      expect.objectContaining({ ...EMERALD_50, quantity: 2 }),
    ]);
    success.mockRestore();
  });

  it('cupom expirado: erro com código e carrinho intacto', async () => {
    await api.cart.addItem({ ...EMERALD_50, quantity: 1 });
    const { result } = await setup();
    const before = result.current.data;
    let applied = true;
    await act(async () => {
      applied = await result.current.applyCoupon('EXPIRADO');
    });
    expect(applied).toBe(false);
    expect(result.current.couponError?.code).toBe('COUPON_EXPIRED');
    expect(result.current.data).toBe(before);

    await act(async () => {
      applied = await result.current.applyCoupon('KURIO10');
    });
    expect(applied).toBe(true);
    expect(result.current.couponError).toBeNull();
    expect(result.current.data?.coupon).toEqual({ code: 'KURIO10' });
    await act(() => result.current.removeCoupon());
    expect(result.current.data?.coupon).toBeNull();
  });

  it('itens esgotados/insuficientes bloqueiam o checkout', async () => {
    await api.cart.addItem({ ...EMERALD_50, quantity: 3 });
    const { updateNft } = await import('@/mocks/db/repositories/catalog');
    updateNft('emerald-ape-042', { editions: [{ id: '1-50', available: 1 }] });
    const { result } = await setup();
    expect(result.current.hasBlockingIssues).toBe(true);
  });
});
