import type { QueryClient } from '@tanstack/react-query';
import { compare, formatEth } from '@/lib/eth';
import type { RealtimeClient } from '@/realtime';
import { applyNftUpdatedToCart } from '../cart/cart.events';
import { applyNftUpdatedToCatalog } from '../catalog/catalog.events';
import { applyNftUpdatedToDetail } from '../nft/nft.events';
import type { ChangeFeed } from './change-feed';

/**
 * Efeitos de `nft.updated` em todos os domínios (registrados uma vez no
 * `RealtimeProvider`). Avisa só quem está vendo o NFT: no carrinho ou no detalhe aberto.
 */
export function registerNftEffects(
  client: RealtimeClient,
  queryClient: QueryClient,
  changes: ChangeFeed,
): () => void {
  return client.subscribe('nft.updated', (event) => {
    applyNftUpdatedToCatalog(queryClient, event);
    const detail = applyNftUpdatedToDetail(queryClient, event);
    const cart = applyNftUpdatedToCart(queryClient, event);
    if (!detail.open && !cart.inCart) return;

    const name = detail.name ?? cart.name ?? 'este NFT';
    const messages: string[] = [];
    if (compare(event.data.price, event.data.previousPrice) !== 0) {
      messages.push(
        `O preço de ${name} mudou de ${formatEth(event.data.previousPrice, { unit: false })} para ${formatEth(event.data.price)}.`,
      );
    }
    for (const label of detail.soldOut) messages.push(`A edição ${label} de ${name} esgotou.`);
    // Estoque que só diminuiu (ex.: a própria compra reservou) não é aviso: só quando falta.
    if (messages.length === 0 && cart.insufficient) {
      messages.push(`A disponibilidade de ${name} mudou. Confira o carrinho.`);
    }
    if (messages.length > 0) changes.push(`nft:${event.resource.id}`, messages);
  });
}
