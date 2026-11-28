/**
 * Amostras válidas de cada contrato, para testes de schema: cada teste parte
 * de um objeto válido e altera só o que está testando. Não são fixtures de
 * mock (essas ficam em src/mocks/fixtures, SPEC-06).
 */
import type {
  AuthResponse,
  Cart,
  CartItem,
  NftDetail,
  NftSummary,
  NftUpdatedEvent,
  Order,
  OrderUpdatedEvent,
  Profile,
  Quote,
  Wallet,
} from '@/contracts';
import { eth } from '@/lib/eth';

const ISO = '2026-07-29T12:00:00.000Z';
const image = {
  src: '/assets/nfts/emerald-ape-042.webp',
  alt: 'Arte do NFT Emerald Ape #042',
  width: 640,
  height: 640,
};

export const sampleNftSummary = (overrides: Partial<NftSummary> = {}): NftSummary => ({
  id: 'emerald-ape-042',
  slug: 'emerald-ape-042',
  name: 'Emerald Ape #042',
  tokenId: '#0042',
  collection: { slug: 'kurio-apes', name: 'Kurio Apes' },
  network: 'ethereum',
  image,
  price: eth('1.19'),
  rating: { value: 4.8, count: 19 },
  listedAt: ISO,
  popularity: 120,
  isNew: false,
  isTrending: true,
  version: 1,
  ...overrides,
});

export const sampleNftDetail = (overrides: Partial<NftDetail> = {}): NftDetail => ({
  ...sampleNftSummary(),
  description: 'Um primata esmeralda da coleção Kurio Apes.',
  gallery: [image],
  editions: [
    { id: '1-1', label: '1/1', supply: 1, available: 0, maxPerOrder: 1 },
    { id: '1-50', label: '1/50', supply: 50, available: 12, maxPerOrder: 3 },
    { id: 'open', label: 'ABERTA', supply: null, available: 999, maxPerOrder: 10 },
  ],
  attributes: [{ trait: 'Fundo', value: 'Cobre' }],
  contract: {
    address: '0x7A42000000000000000000000000000000019E8a',
    standard: 'ERC-721',
    verified: true,
  },
  copyright: '© 2026 Kurio',
  creator: { name: 'Ana Lima', handle: '@analima' },
  reviews: [{ id: 'r1', author: 'Bruno', rating: 5, comment: 'Incrível.', createdAt: ISO }],
  ...overrides,
});

export const sampleCartItem = (overrides: Partial<CartItem> = {}): CartItem => ({
  id: 'item-1',
  nftId: 'emerald-ape-042',
  editionId: '1-50',
  editionLabel: '1/50',
  quantity: 2,
  unitPrice: eth('1.19'),
  priceAtAdd: eth('1.19'),
  available: 12,
  maxPerOrder: 3,
  nft: { name: 'Emerald Ape #042', tokenId: '#0042', image, version: 1 },
  issues: [],
  ...overrides,
});

export const sampleCart = (overrides: Partial<Cart> = {}): Cart => ({
  id: 'cart-1',
  owner: { type: 'user', userId: 'u-ana' },
  items: [sampleCartItem()],
  coupon: null,
  itemCount: 2,
  version: 3,
  updatedAt: ISO,
  ...overrides,
});

/** Carrinho do Figma: 26.83 de subtotal + 0.016 de taxa = 26.846. */
export const sampleQuote = (overrides: Partial<Quote> = {}): Quote => ({
  id: 'quote-1',
  hash: 'qh_8f3a91c2',
  cartVersion: 3,
  network: 'ethereum',
  items: [
    {
      nftId: 'emerald-ape-042',
      editionId: '1-50',
      editionLabel: '1/50',
      name: 'Emerald Ape #042',
      quantity: 2,
      unitPrice: eth('1.19'),
      lineTotal: eth('2.38'),
      available: 12,
    },
    {
      nftId: 'neon-vessel-552',
      editionId: '1-1',
      editionLabel: '1/1',
      name: 'Neon Vessel #552',
      quantity: 1,
      unitPrice: eth('24.45'),
      lineTotal: eth('24.45'),
      available: 1,
    },
  ],
  subtotal: eth('26.83'),
  discount: eth('0'),
  networkFee: eth('0.016'),
  total: eth('26.846'),
  coupon: null,
  issues: [],
  issuedAt: ISO,
  expiresAt: '2026-07-29T12:02:00.000Z',
  ...overrides,
});

export const sampleOrder = (overrides: Partial<Order> = {}): Order => ({
  id: 'order-1',
  number: 'KUR-000123',
  status: 'confirmed',
  version: 2,
  createdAt: ISO,
  updatedAt: ISO,
  network: 'ethereum',
  wallet: {
    id: 'w-1',
    label: 'Principal',
    provider: 'metamask',
    address: '0xA91F00000000000000000000000000000000E82C',
  },
  items: [
    {
      nftId: 'emerald-ape-042',
      editionId: '1-50',
      editionLabel: '1/50',
      name: 'Emerald Ape #042',
      tokenId: '#0042',
      image,
      quantity: 2,
      unitPrice: eth('1.19'),
      lineTotal: eth('2.38'),
    },
  ],
  subtotal: eth('2.38'),
  discount: eth('0.238'),
  coupon: { code: 'KURIO10', amount: eth('0.238') },
  networkFee: eth('0.016'),
  total: eth('2.158'),
  txHash: `0x${'a'.repeat(64)}`,
  failureReason: null,
  ...overrides,
});

export const sampleWallet = (overrides: Partial<Wallet> = {}): Wallet => ({
  id: 'w-1',
  slot: 'primary',
  label: 'Principal',
  provider: 'metamask',
  address: '0xA91F00000000000000000000000000000000E82C',
  network: 'ethereum',
  ensName: null,
  sameAsPrimary: false,
  updatedAt: ISO,
  ...overrides,
});

export const sampleProfile = (overrides: Partial<Profile> = {}): Profile => ({
  displayName: 'Ana Lima',
  username: 'ana',
  email: 'ana@kurio.dev',
  ensName: 'ana.eth',
  walletNickname: 'Principal',
  avatarUrl: null,
  version: 1,
  updatedAt: ISO,
  ...overrides,
});

export const sampleAuthResponse = (): AuthResponse => ({
  user: {
    id: 'u-ana',
    username: 'ana',
    displayName: 'Ana Lima',
    email: 'ana@kurio.dev',
    avatarUrl: null,
  },
  session: { token: 'tok_0123456789abcdef', expiresAt: ISO },
});

export const sampleNftUpdatedEvent = (
  overrides: Partial<NftUpdatedEvent> = {},
): NftUpdatedEvent => ({
  id: '0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e01',
  type: 'nft.updated',
  resource: { type: 'nft', id: 'emerald-ape-042' },
  version: 2,
  occurredAt: ISO,
  audience: { scope: 'public' },
  data: {
    price: eth('1.31'),
    previousPrice: eth('1.19'),
    editions: [{ id: '1-50', available: 11 }],
  },
  ...overrides,
});

export const sampleOrderUpdatedEvent = (
  overrides: Partial<OrderUpdatedEvent> = {},
): OrderUpdatedEvent => ({
  id: '5c2e9a4b-1d3f-4e6a-8b7c-0f9e8d7c6b5a',
  type: 'order.updated',
  resource: { type: 'order', id: 'order-1' },
  version: 2,
  occurredAt: ISO,
  audience: { scope: 'user', userId: 'u-ana' },
  data: { status: 'confirmed', txHash: `0x${'a'.repeat(64)}`, failureReason: null },
  ...overrides,
});
