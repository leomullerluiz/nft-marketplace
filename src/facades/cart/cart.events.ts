import type { QueryClient } from '@tanstack/react-query';
import type { Cart, NftUpdatedEvent } from '@/contracts';
import { markQuoteStale } from '../quote/quote-stale';
import { rootKeys, type CartScope } from '../shared/keys';

export interface CartChange {
  inCart: boolean;
  name: string | null;
  /** A edição no carrinho ficou sem estoque para a quantidade escolhida. */
  insufficient: boolean;
}

/**
 * `nft.updated` de NFT que está no carrinho: o servidor recalcula `issues` e a
 * cotação muda. Invalida o carrinho (e a cotação, sob a mesma raiz) e marca a
 * cotação em tela como desatualizada até a próxima chegar.
 */
export function applyNftUpdatedToCart(
  queryClient: QueryClient,
  event: NftUpdatedEvent,
): CartChange {
  const change: CartChange = { inCart: false, name: null, insufficient: false };
  for (const query of queryClient.getQueryCache().findAll({ queryKey: rootKeys.cart })) {
    // Só o carrinho em si: ['cart', scope].
    if (query.queryKey.length !== 2) continue;
    const cart = query.state.data as Cart | undefined;
    const item = cart?.items.find((entry) => entry.nftId === event.resource.id);
    if (!item) continue;
    const scope = query.queryKey[1] as CartScope;
    change.inCart = true;
    change.name = item.nft.name;
    const edition = event.data.editions.find((entry) => entry.id === item.editionId);
    if (edition && edition.available < item.quantity) change.insufficient = true;
    markQuoteStale(queryClient, scope);
    void queryClient.invalidateQueries({ queryKey: rootKeys.cartOf(scope) });
  }
  return change;
}
