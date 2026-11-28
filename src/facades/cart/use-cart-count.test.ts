import { waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { api } from '@/services/api';
import { server } from '@/test/msw-server';
import { renderHookWithProviders } from '@/test/render';
import { cartKeys, currentCartScope } from './cart.queries';
import { useCartCount } from './use-cart-count';

describe('useCartCount', () => {
  it('conta os itens do carrinho do visitante', async () => {
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    const { result, queryClient } = await renderHookWithProviders(() => useCartCount(null));
    expect(result.current).toBe(0);
    await waitFor(() => expect(result.current).toBe(2));
    // Cache no escopo do visitante (`guest:<token>`).
    expect(queryClient.getQueryData(cartKeys.detail(currentCartScope(null)))).toMatchObject({
      itemCount: 2,
    });
  });

  it('usa o escopo do usuário quando há sessão', () => {
    expect(currentCartScope('u-1')).toBe('user:u-1');
    expect(currentCartScope(null)).toMatch(/^guest:/);
  });

  it('falha ao carregar não quebra: contador fica em 0', async () => {
    server.use(http.get('*/cart', () => HttpResponse.json({ code: 'INTERNAL' }, { status: 500 })));
    const { result, queryClient } = await renderHookWithProviders(() => useCartCount(null));
    await waitFor(() =>
      expect(queryClient.getQueryState(cartKeys.detail(currentCartScope(null)))?.status).toBe(
        'error',
      ),
    );
    expect(result.current).toBe(0);
  });
});
