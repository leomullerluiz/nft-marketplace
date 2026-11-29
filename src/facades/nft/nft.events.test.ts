import { QueryObserver } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import type { NftDetail } from '@/contracts';
import { eth } from '@/lib/eth';
import { sampleNftDetail, sampleNftUpdatedEvent } from '@/test/contract-samples';
import { createTestQueryClient } from '@/test/query-client';
import { applyNftUpdatedToDetail } from './nft.events';
import { nftKeys } from './nft.queries';

const key = nftKeys.detail('emerald-ape-042');

describe('applyNftUpdatedToDetail', () => {
  it('aplica preço, edições e versão; informa edições que esgotaram', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(key, sampleNftDetail());
    const change = applyNftUpdatedToDetail(
      queryClient,
      sampleNftUpdatedEvent({
        data: {
          price: eth('1.31'),
          previousPrice: eth('1.19'),
          editions: [{ id: '1-50', available: 0 }],
        },
      }),
    );
    expect(change).toEqual({ open: false, name: 'Emerald Ape #042', soldOut: ['1/50'] });
    const detail = queryClient.getQueryData<NftDetail>(key);
    expect(detail).toMatchObject({ price: '1.31', version: 2 });
    expect(detail?.editions.map((edition) => edition.available)).toEqual([0, 0, 999]);
  });

  it('detalhe aberto (com observador) é sinalizado; evento antigo é ignorado', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(key, sampleNftDetail({ version: 3 }));
    const unsubscribe = new QueryObserver(queryClient, {
      queryKey: key,
      enabled: false,
    }).subscribe(() => {});
    const change = applyNftUpdatedToDetail(queryClient, sampleNftUpdatedEvent({ version: 3 }));
    unsubscribe();
    expect(change).toMatchObject({ open: true, soldOut: [] });
    expect(queryClient.getQueryData<NftDetail>(key)?.price).toBe('1.19');
  });

  it('sem detalhe em cache: não cria dados', () => {
    const queryClient = createTestQueryClient();
    expect(applyNftUpdatedToDetail(queryClient, sampleNftUpdatedEvent())).toEqual({
      open: false,
      name: null,
      soldOut: [],
    });
    expect(queryClient.getQueryData(key)).toBeUndefined();
  });
});
