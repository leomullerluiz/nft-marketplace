import type { EthString, NftDetail, NftUpdatedEvent, Order, OrderUpdatedEvent } from '@/contracts';
import { createUuid } from '@/lib/ids';
import { clock } from '../utils/clock';

/** `nft.updated` com a versão atual do NFT (já incrementada). */
export function nftUpdatedEvent(nft: NftDetail, previousPrice: EthString): NftUpdatedEvent {
  return {
    id: createUuid(),
    type: 'nft.updated',
    resource: { type: 'nft', id: nft.id },
    version: nft.version,
    occurredAt: clock.iso(),
    audience: { scope: 'public' },
    data: {
      price: nft.price,
      previousPrice,
      editions: nft.editions.map((edition) => ({ id: edition.id, available: edition.available })),
    },
  };
}

/** `order.updated` só para o dono do pedido. */
export function orderUpdatedEvent(order: Order, userId: string): OrderUpdatedEvent {
  return {
    id: createUuid(),
    type: 'order.updated',
    resource: { type: 'order', id: order.id },
    version: order.version,
    occurredAt: clock.iso(),
    audience: { scope: 'user', userId },
    data: { status: order.status, txHash: order.txHash, failureReason: order.failureReason },
  };
}
