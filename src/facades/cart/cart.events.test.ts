import { describe, expect, it, vi } from 'vitest';
import { sampleCart, sampleNftUpdatedEvent, sampleQuote } from '@/test/contract-samples';
import { createTestQueryClient } from '@/test/query-client';
import { quoteStaleKey } from '../quote/quote-stale';
import { rootKeys } from '../shared/keys';
import { applyNftUpdatedToCart } from './cart.events';

const scope = 'user:u-ana' as const;

function setup() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(rootKeys.cartOf(scope), sampleCart());
  queryClient.setQueryData([...rootKeys.cartOf(scope), 'quote', {}], sampleQuote());
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  return { queryClient, invalidate };
}

describe('applyNftUpdatedToCart', () => {
  it('NFT no carrinho: invalida carrinho e cotação e marca a cotação como desatualizada', () => {
    const { queryClient, invalidate } = setup();
    const change = applyNftUpdatedToCart(queryClient, sampleNftUpdatedEvent());
    expect(change).toEqual({ inCart: true, name: 'Emerald Ape #042', insufficient: false });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['cart', scope] });
    expect(queryClient.getQueryData<number>(quoteStaleKey(scope))).toBeGreaterThan(0);
    // A invalidação pela raiz do escopo alcança a cotação.
    expect(queryClient.getQueryState([...rootKeys.cartOf(scope), 'quote', {}])?.isInvalidated).toBe(
      true,
    );
  });

  it('NFT fora do carrinho: nada muda', () => {
    const { queryClient, invalidate } = setup();
    const change = applyNftUpdatedToCart(
      queryClient,
      sampleNftUpdatedEvent({ resource: { type: 'nft', id: 'outro' } }),
    );
    expect(change).toEqual({ inCart: false, name: null, insufficient: false });
    expect(invalidate).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(quoteStaleKey(scope))).toBeUndefined();
  });

  it('sem carrinho em cache: nada muda', () => {
    const queryClient = createTestQueryClient();
    expect(applyNftUpdatedToCart(queryClient, sampleNftUpdatedEvent()).inCart).toBe(false);
  });
});
