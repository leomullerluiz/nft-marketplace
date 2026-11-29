import { QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import type { NftUpdatedEvent } from '@/contracts';
import { eth } from '@/lib/eth';
import type { RealtimeClient } from '@/realtime';
import { sampleCart, sampleNftDetail, sampleNftUpdatedEvent } from '@/test/contract-samples';
import { createTestQueryClient } from '@/test/query-client';
import { nftKeys } from '../nft/nft.queries';
import { rootKeys } from '../shared/keys';
import type { ChangeFeed } from './change-feed';
import { registerNftEffects } from './register-nft-effects';

function setup() {
  let handler: ((event: NftUpdatedEvent) => void) | undefined;
  const unsubscribe = vi.fn();
  const client = {
    subscribe: (_type: string, next: (event: NftUpdatedEvent) => void) => {
      handler = next;
      return unsubscribe;
    },
  } as unknown as RealtimeClient;
  const push = vi.fn();
  const changes = { push } as unknown as ChangeFeed;
  const queryClient = createTestQueryClient();
  const cleanup = registerNftEffects(client, queryClient, changes);
  return {
    queryClient,
    push,
    emit: (event: NftUpdatedEvent) => handler!(event),
    cleanup,
    unsubscribe,
  };
}

function openDetail(queryClient: ReturnType<typeof createTestQueryClient>) {
  const key = nftKeys.detail('emerald-ape-042');
  queryClient.setQueryData(key, sampleNftDetail());
  return new QueryObserver(queryClient, { queryKey: key, enabled: false }).subscribe(() => {});
}

describe('registerNftEffects', () => {
  it('detalhe aberto: avisa preço e edição esgotada', () => {
    const { queryClient, push, emit } = setup();
    const close = openDetail(queryClient);
    emit(
      sampleNftUpdatedEvent({
        data: {
          price: eth('1.31'),
          previousPrice: eth('1.19'),
          editions: [{ id: '1-50', available: 0 }],
        },
      }),
    );
    close();
    expect(push).toHaveBeenCalledWith('nft:emerald-ape-042', [
      'O preço de Emerald Ape #042 mudou de 1.19 para 1.31 ETH.',
      'A edição 1/50 de Emerald Ape #042 esgotou.',
    ]);
  });

  it('no carrinho, estoque abaixo da quantidade: aviso de disponibilidade', () => {
    const { queryClient, push, emit } = setup();
    queryClient.setQueryData(rootKeys.cartOf('user:u-ana'), sampleCart()); // 2 unidades
    emit(
      sampleNftUpdatedEvent({
        data: {
          price: eth('1.19'),
          previousPrice: eth('1.19'),
          editions: [{ id: '1-50', available: 1 }],
        },
      }),
    );
    expect(push).toHaveBeenCalledWith('nft:emerald-ape-042', [
      'A disponibilidade de Emerald Ape #042 mudou. Confira o carrinho.',
    ]);
  });

  it('no carrinho, estoque só diminuiu (ainda suficiente, ex.: a própria compra): sem aviso', () => {
    const { queryClient, push, emit } = setup();
    queryClient.setQueryData(rootKeys.cartOf('user:u-ana'), sampleCart());
    emit(
      sampleNftUpdatedEvent({
        data: {
          price: eth('1.19'),
          previousPrice: eth('1.19'),
          editions: [{ id: '1-50', available: 9 }],
        },
      }),
    );
    expect(push).not.toHaveBeenCalled();
  });

  it('ninguém vendo o NFT: atualiza o cache sem avisar', () => {
    const { push, emit, cleanup, unsubscribe } = setup();
    emit(sampleNftUpdatedEvent());
    expect(push).not.toHaveBeenCalled();
    cleanup();
    expect(unsubscribe).toHaveBeenCalled();
  });
});
