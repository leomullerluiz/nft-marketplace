import { act, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import * as notifyModule from '@/lib/notify';
import { api } from '@/services/api';
import { server } from '@/test/msw-server';
import { renderHookWithProviders } from '@/test/render';
import { nftKeys } from './nft.queries';
import { useNftDetailFacade } from './use-nft-detail-facade';

async function setup(nftId = 'emerald-ape-042', route = `/nft/${nftId}`) {
  const utils = await renderHookWithProviders(() => useNftDetailFacade(nftId), { route });
  await waitFor(() => expect(utils.result.current.view).not.toBe('loading'));
  return utils;
}

describe('useNftDetailFacade', () => {
  it('NFT inexistente vira NFT_NOT_FOUND', async () => {
    const { result } = await setup('nao-existe');
    expect(result.current.view).toBe('error');
    expect(result.current.error?.code).toBe('NFT_NOT_FOUND');
  });

  it('seleciona a primeira edição disponível e limita a quantidade', async () => {
    const { result } = await setup();
    expect(result.current.selectedEdition?.id).toBe('1-10');
    expect(result.current.maxQuantity).toBe(2);
    act(() => result.current.setQuantity(5));
    expect(result.current.quantity).toBe(2);
  });

  it('a edição da URL vale (esgotada → sem compra)', async () => {
    const { result } = await setup('emerald-ape-042', '/nft/emerald-ape-042?edicao=1-1');
    expect(result.current.selectedEdition?.id).toBe('1-1');
    expect(result.current.canBuy).toBe(false);
    expect(result.current.unavailableReason).toBe('sold-out');
  });

  it('trocar de edição atualiza a URL e volta a quantidade para 1', async () => {
    const { result, router } = await setup();
    act(() => result.current.setQuantity(2));
    expect(result.current.quantity).toBe(2);
    act(() => result.current.selectEdition('1-50'));
    await waitFor(() => expect(result.current.selectedEdition?.id).toBe('1-50'));
    expect(result.current.quantity).toBe(1);
    expect(router.state.location.search).toMatchObject({ edicao: '1-50' });
  });

  it('addToCart envia edição e quantidade; o carrinho passa a contar', async () => {
    const add = vi.spyOn(api.cart, 'addItem');
    const success = vi.spyOn(notifyModule.notify, 'success');
    const { result } = await setup('emerald-ape-042', '/nft/emerald-ape-042?edicao=1-50');
    act(() => result.current.setQuantity(2));
    let ok = false;
    await act(async () => {
      ok = await result.current.addToCart();
    });
    expect(ok).toBe(true);
    expect(add).toHaveBeenCalledWith({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    expect(success).toHaveBeenCalledWith('Adicionado ao carrinho', expect.anything());
    await waitFor(() => expect(result.current.inCartQuantity).toBe(2));
    expect(result.current.maxQuantity).toBe(1);
    expect(result.current.quantity).toBe(1);
    add.mockRestore();
    success.mockRestore();
  });

  it('limite do carrinho: com o máximo já no carrinho, não dá para comprar', async () => {
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 3 });
    const { result } = await setup('emerald-ape-042', '/nft/emerald-ape-042?edicao=1-50');
    await waitFor(() => expect(result.current.inCartQuantity).toBe(3));
    expect(result.current.unavailableReason).toBe('cart-limit');
    expect(result.current.canBuy).toBe(false);
  });

  it('409 de estoque avisa com o disponível e revalida o detalhe', async () => {
    server.use(
      http.post('*/cart/items', () =>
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
    const { result, queryClient } = await setup(
      'emerald-ape-042',
      '/nft/emerald-ape-042?edicao=1-50',
    );
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    let ok = true;
    await act(async () => {
      ok = await result.current.addToCart();
    });
    expect(ok).toBe(false);
    expect(error).toHaveBeenCalledWith(
      'Estoque mudou: você pode levar no máximo 1 desta edição.',
      expect.anything(),
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: nftKeys.detail('emerald-ape-042') });
    error.mockRestore();
  });

  it('buyNow adiciona e vai para o carrinho', async () => {
    const { result, router } = await setup('emerald-ape-042', '/nft/emerald-ape-042?edicao=1-50');
    await act(async () => {
      await result.current.buyNow();
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/carrinho'));
  });
});
