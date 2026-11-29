import { QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import type { RealtimeClient } from '@/realtime';
import { sampleNftDetail, sampleNftSummary } from '@/test/contract-samples';
import { createTestQueryClient } from '@/test/query-client';
import { observeRestVersions, reconcile } from './realtime-sync';

describe('reconcile', () => {
  it('refaz só as queries ativas de NFTs, carrinho e pedidos', async () => {
    const queryClient = createTestQueryClient();
    const fetched: string[] = [];
    const watch = (queryKey: unknown[]) => {
      queryClient.setQueryData(queryKey, 1);
      return new QueryObserver(queryClient, {
        queryKey,
        queryFn: () => {
          fetched.push(JSON.stringify(queryKey));
          return 2;
        },
        staleTime: Infinity,
      }).subscribe(() => {});
    };
    const stops = [
      watch(['public', 'nfts', 'detail', 'a']),
      watch(['cart', 'user:u-ana']),
      watch(['private', 'u-ana', 'orders']),
      watch(['private', 'u-ana', 'profile']),
    ];
    queryClient.setQueryData(['public', 'nfts', 'detail', 'inativo'], 1);

    await reconcile(queryClient);
    stops.forEach((stop) => stop());
    expect(fetched.sort()).toEqual(
      [
        '["cart","user:u-ana"]',
        '["private","u-ana","orders"]',
        '["public","nfts","detail","a"]',
      ].sort(),
    );
  });
});

describe('observeRestVersions', () => {
  it('detalhe, lista e destaque vindos do REST elevam o piso de versão', async () => {
    const queryClient = createTestQueryClient();
    const observeVersion = vi.fn();
    const stop = observeRestVersions({ observeVersion } as unknown as RealtimeClient, queryClient);

    await queryClient.fetchQuery({
      queryKey: ['public', 'nfts', 'detail', 'emerald-ape-042'],
      queryFn: () => sampleNftDetail({ version: 4 }),
    });
    await queryClient.fetchQuery({
      queryKey: ['public', 'nfts', 'list', {}],
      queryFn: () => ({ items: [sampleNftSummary({ id: 'b', version: 2 })] }),
    });
    await queryClient.fetchQuery({
      queryKey: ['public', 'nfts', 'featured'],
      queryFn: () => ({
        featured: sampleNftSummary({ id: 'c', version: 3 }),
        hero: [sampleNftSummary({ id: 'd', version: 1 })],
      }),
    });
    await queryClient.fetchQuery({ queryKey: ['cart', 'x'], queryFn: () => ({ version: 9 }) });
    stop();

    expect(observeVersion.mock.calls).toEqual([
      ['nft:emerald-ape-042', 4],
      ['nft:b', 2],
      ['nft:c', 3],
      ['nft:d', 1],
    ]);
  });
});
