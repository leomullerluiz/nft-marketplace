import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { Network, Quote } from '@/contracts';
import { api } from '@/services/api';
import { useCartDetail } from '../cart/use-add-to-cart';
import { useCartScope } from '../cart/use-cart-scope';
import { toFacadeState, type Facade } from '../shared/view-state';
import { quoteKeys } from './quote.queries';
import { quoteStaleKey } from './quote-stale';

export interface QuoteFacade extends Facade<Quote> {
  network: Network;
  setNetwork(network: Network): void;
  /** Valores na tela são de uma cotação anterior (carrinho ou rede mudou; eventos na SPEC-16). */
  isStale: boolean;
}

export interface QuoteFacadeOptions {
  /** Rede controlada por quem usa (no checkout vem da carteira, SPEC-17). */
  network?: Network;
  /** `review`: cotação da revisão do pedido (SPEC-17). */
  purpose?: 'summary' | 'review';
}

/**
 * Cotação do carrinho atual (`POST /quotes`): a fonte dos valores exibidos.
 * Muda a versão do carrinho ou a rede → nova cotação; enquanto chega, os
 * valores anteriores ficam marcados como desatualizados.
 */
export function useQuoteFacade(options: QuoteFacadeOptions = {}): QuoteFacade {
  const [ownNetwork, setNetwork] = useState<Network>('ethereum');
  const network = options.network ?? ownNetwork;
  const scope = useCartScope();
  const cart = useCartDetail();
  const version = cart?.version ?? 0;
  const result = useQuery({
    queryKey: quoteKeys.detail(scope, version, network),
    queryFn: ({ signal }) => api.quotes.create({ network, purpose: options.purpose }, signal),
    enabled: (cart?.items.length ?? 0) > 0,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  // Marca de evento (SPEC-16): vale até chegar uma cotação mais nova que ela.
  const { data: staleAt = 0 } = useQuery({
    queryKey: quoteStaleKey(scope),
    queryFn: ({ queryKey, client }) => client.getQueryData<number>(queryKey) ?? 0,
    initialData: 0,
    staleTime: Infinity,
  });
  return {
    ...toFacadeState(result),
    network,
    setNetwork,
    isStale: result.isPlaceholderData || staleAt > result.dataUpdatedAt,
  };
}
