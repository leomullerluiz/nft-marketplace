import type { Order, OrderStatus } from '@/contracts';
import { eth } from '@/lib/eth';
import { mutate } from '@/mocks/db/database';
import { storyNft } from '@/stories/fixtures/nfts';

/** Pedido do Figma (2 NFTs, Ethereum, carteira Principal). */
export function storyOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'order-story',
    number: 'KUR-000123',
    status: 'confirmed',
    version: 2,
    createdAt: '2026-07-29T12:00:00.000Z',
    updatedAt: '2026-07-29T12:00:03.000Z',
    network: 'ethereum',
    wallet: {
      id: 'w-ana-primary',
      label: 'Principal',
      provider: 'metamask',
      address: '0xA91F3b5C7d9E0f1A2b3C4d5E6f7A8b9C0d1EE82C',
    },
    items: [
      {
        nftId: storyNft.id,
        editionId: '1-50',
        editionLabel: '1/50',
        name: storyNft.name,
        tokenId: storyNft.tokenId,
        image: storyNft.image,
        quantity: 2,
        unitPrice: eth('1.19'),
        lineTotal: eth('2.38'),
      },
      {
        nftId: 'neon-vessel-552',
        editionId: '1-1',
        editionLabel: '1/1',
        name: 'Neon Vessel #552',
        tokenId: '#0552',
        image: storyNft.image,
        quantity: 1,
        unitPrice: eth('24.45'),
        lineTotal: eth('24.45'),
      },
    ],
    subtotal: eth('26.83'),
    discount: eth('0'),
    coupon: null,
    networkFee: eth('0.016'),
    total: eth('26.846'),
    txHash: '0xa91f3b5c7d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3ee82c',
    failureReason: null,
    ...overrides,
  };
}

const BY_STATUS: Record<OrderStatus, Partial<Order>> = {
  pending: { status: 'pending', version: 1, txHash: null },
  confirmed: {},
  rejected: { status: 'rejected', txHash: null, failureReason: 'Saldo insuficiente na carteira' },
};

/**
 * Stories de `Pages/OrderStatus`: grava no banco simulado um pedido com id
 * fixo (a rota precisa dele). Pendente fica pendente (pagamento agendado
 * para daqui a 1 dia).
 */
export function seedOrder(id: string, userId: string, status: OrderStatus): void {
  const order = storyOrder({ id, ...BY_STATUS[status] });
  mutate((db) => {
    db.orders = [
      ...db.orders.filter((record) => record.order.id !== id),
      {
        order,
        userId,
        idempotencyKey: `story-${id}`,
        payloadHash: 'story',
        resolveAt: Date.now() + 86_400_000,
        plannedOutcome: 'confirmed',
        plannedReason: null,
      },
    ];
  });
}
