import { act, waitFor } from '@testing-library/react';
import { delay, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { api } from '@/services/api';
import { server } from '@/test/msw-server';
import { renderHookWithProviders } from '@/test/render';
import { useCartFacade } from '../cart/use-cart-facade';
import type { CartScope } from '../shared/keys';
import { markQuoteStale } from './quote-stale';
import { useQuoteFacade } from './use-quote-facade';

function useBoth() {
  return { cart: useCartFacade(), quote: useQuoteFacade() };
}

async function setup() {
  await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
  const utils = await renderHookWithProviders(() => useBoth());
  await waitFor(() => expect(utils.result.current.quote.view).toBe('success'));
  return utils;
}

describe('useQuoteFacade', () => {
  it('evento marca a cotação como desatualizada até chegar uma nova', async () => {
    const { result, queryClient } = await setup();
    expect(result.current.quote.isStale).toBe(false);
    const scope = queryClient
      .getQueryCache()
      .findAll({ queryKey: ['cart'] })
      .find((query) => query.queryKey.length === 2)!.queryKey[1] as CartScope;
    act(() => markQuoteStale(queryClient, scope, Date.now() + 1));
    await waitFor(() => expect(result.current.quote.isStale).toBe(true));
    await act(() => queryClient.invalidateQueries({ queryKey: ['cart', scope] }));
    await waitFor(() => expect(result.current.quote.isStale).toBe(false));
  });

  it('cota o carrinho atual na rede padrão', async () => {
    const { result } = await setup();
    expect(result.current.quote.data).toMatchObject({
      network: 'ethereum',
      subtotal: '1.19',
      networkFee: '0.016',
      total: '1.206',
    });
  });

  it('nova versão do carrinho: a cotação antiga (atrasada) não aparece', async () => {
    const { result } = await setup();
    let first = true;
    server.use(
      http.post('*/quotes', async () => {
        // A cotação da versão intermediária demora mais que a da final.
        if (first) {
          first = false;
          await delay(300);
        }
        return undefined;
      }),
    );
    await act(() =>
      result.current.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 }),
    );
    await act(() =>
      result.current.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-10', quantity: 1 }),
    );
    const version = result.current.cart.data!.version;
    await waitFor(() => expect(result.current.quote.data?.cartVersion).toBe(version));
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(result.current.quote.data?.cartVersion).toBe(version);
    expect(result.current.quote.data?.subtotal).toBe('3.57');
  });

  it('trocar a rede refaz a cotação (valores anteriores marcados como desatualizados)', async () => {
    const { result } = await setup();
    act(() => result.current.quote.setNetwork('polygon'));
    expect(result.current.quote.isStale).toBe(true);
    await waitFor(() => expect(result.current.quote.data?.network).toBe('polygon'));
    expect(result.current.quote.data?.networkFee).toBe('0.002');
    expect(result.current.quote.isStale).toBe(false);
  });
});
