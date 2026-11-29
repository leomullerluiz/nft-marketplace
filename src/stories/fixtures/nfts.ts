/**
 * Dados de exemplo para stories de componentes (sem MSW). Stories de página
 * (`Pages/`) usam a API simulada de verdade.
 */
import type {
  CartItem,
  Facet,
  ImageRef,
  Network,
  NftDetail,
  NftSummary,
  Quote,
  Wallet,
} from '@/contracts';
import { eth, type EthString } from '@/lib/eth';

const PALETTES = [
  ['#38220F', '#D28A4C', '#F5F1EB'],
  ['#241612', '#E3A44E', '#F0805F'],
  ['#140D0A', '#00A66C', '#E89B55'],
  ['#2F1D15', '#F0805F', '#CFB28C'],
] as const;

function art(name: string, index: number): ImageRef {
  const [background, primary, accent] = PALETTES[index % PALETTES.length]!;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${background}"/><circle cx="${40 + (index % 3) * 10}" cy="45" r="26" fill="${primary}"/><circle cx="66" cy="68" r="12" fill="${accent}"/></svg>`;
  return {
    src: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    alt: `Arte do NFT ${name}`,
    width: 640,
    height: 640,
  };
}

const RAW: Array<[string, string, string, Network, string, string?, boolean?]> = [
  ['Emerald Ape #042', 'arte-digital', 'Arte digital', 'ethereum', '1.19'],
  ['Sage Nomad #009', 'generativa', 'Generativa', 'polygon', '0.84'],
  ['Neon Vessel #552', 'arte-3d', 'Arte 3D', 'ethereum', '1.99', '2.29', true],
  ['Cosmic Bloom #118', 'arte-digital', 'Arte digital', 'solana', '2.45'],
  ['Violet Nomad #314', 'generativa', 'Generativa', 'ethereum', '3.1'],
  ['Ivory Baron #088', 'colecionaveis', 'Colecionáveis', 'polygon', '5.6'],
  ['Golden Beat #207', 'musica', 'Música', 'ethereum', '0.75'],
  ['Golden Signal #160', 'musica', 'Música', 'polygon', '0.38'],
  ['Titan Relic #777', 'colecionaveis', 'Colecionáveis', 'ethereum', '12.3', undefined, true],
  ['Quiet Pixel #001', 'utilidade', 'Utilidade', 'solana', '0.02'],
];

export const storyNfts: NftSummary[] = RAW.map(
  ([name, slug, collection, network, price, oldPrice, rare], index) => {
    const id = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/-$/, '');
    return {
      id,
      slug: id,
      name,
      tokenId: `#${String(index + 1).padStart(4, '0')}`,
      collection: { slug, name: collection },
      network,
      image: art(name, index),
      price: eth(price),
      ...(oldPrice ? { oldPrice: eth(oldPrice) } : {}),
      ...(rare ? { badge: 'RARO' as const } : {}),
      rating: { value: 4.8, count: 19 },
      listedAt: '2026-07-29T12:00:00.000Z',
      popularity: 100 - index,
      isNew: index % 3 === 0,
      isTrending: index % 2 === 0,
      version: 1,
    };
  },
);

export const storyNft = storyNfts[0]!;
export const storyPromoNft = storyNfts[2]!;

export const storyFacets: {
  collections: Facet[];
  networks: Facet[];
  priceRange: { min: EthString; max: EthString };
} = {
  collections: [
    { value: 'arte-digital', label: 'Arte digital', count: 33 },
    { value: 'fotografia', label: 'Fotografia', count: 12 },
    { value: 'musica', label: 'Música', count: 65 },
    { value: 'arte-3d', label: 'Arte 3D', count: 39 },
    { value: 'colecionaveis', label: 'Colecionáveis', count: 23 },
    { value: 'generativa', label: 'Generativa', count: 17 },
    { value: 'jogos', label: 'Jogos', count: 19 },
    { value: 'assinaturas', label: 'Assinaturas', count: 13 },
    { value: 'utilidade', label: 'Utilidade', count: 18 },
  ],
  networks: [
    { value: 'ethereum', label: 'Ethereum', count: 119 },
    { value: 'polygon', label: 'Polygon', count: 78 },
    { value: 'solana', label: 'Solana', count: 86 },
  ],
  priceRange: { min: eth('0.02'), max: eth('12.3') },
};

/** Detalhe completo para stories de produto. */
export const storyNftDetail: NftDetail = {
  ...storyNft,
  description:
    'Emerald Ape #042 faz parte da coleção Arte digital. Peça com contrato verificado na rede Ethereum, criada por Iara Duarte.',
  gallery: [0, 1, 2, 3].map((index) => ({
    ...art(storyNft.name, index),
    alt: `Arte do NFT ${storyNft.name}, variação ${index + 1} de 4`,
  })),
  editions: [
    { id: '1-1', label: '1/1', supply: 1, available: 0, maxPerOrder: 1 },
    { id: '1-10', label: '1/10', supply: 10, available: 4, maxPerOrder: 2 },
    { id: '1-50', label: '1/50', supply: 50, available: 12, maxPerOrder: 3 },
    { id: 'open', label: 'ABERTA', supply: null, available: 999, maxPerOrder: 10 },
  ],
  attributes: [
    { trait: 'Fundo', value: 'Âmbar' },
    { trait: 'Série', value: 'Kurio Apes' },
    { trait: 'Raridade', value: 'Comum' },
  ],
  contract: {
    address: '0x7A42000000000000000000000000000000019E8a',
    standard: 'ERC-721',
    verified: true,
  },
  copyright: '© 2026 Iara Duarte. Licença de uso pessoal e exibição.',
  creator: { name: 'Iara Duarte', handle: '@iara' },
  reviews: [
    {
      id: 'r1',
      author: 'Marina C.',
      rating: 5,
      comment: 'Arte impecável e entrega instantânea na carteira.',
      createdAt: '2026-07-20T12:00:00.000Z',
    },
    {
      id: 'r2',
      author: 'Diego R.',
      rating: 4,
      comment: 'Ótima peça, a edição 1/50 vale muito.',
      createdAt: '2026-07-18T12:00:00.000Z',
    },
  ],
};

/** Linha de carrinho para stories (arte gerada, sem depender da API). */
export const storyCartItem = (overrides: Partial<CartItem> = {}): CartItem => ({
  id: 'line-1',
  nftId: storyNft.id,
  editionId: '1-50',
  editionLabel: '1/50',
  quantity: 2,
  unitPrice: storyNft.price,
  priceAtAdd: storyNft.price,
  available: 12,
  maxPerOrder: 3,
  nft: { name: storyNft.name, tokenId: storyNft.tokenId, image: storyNft.image, version: 1 },
  issues: [],
  ...overrides,
});

/** Cotação de exemplo (valores como a API devolve). */
export const storyQuote: Quote = {
  id: 'quote-1',
  hash: 'f3a9c2d18b',
  cartVersion: 2,
  network: 'ethereum',
  items: [
    {
      nftId: storyNft.id,
      editionId: '1-50',
      editionLabel: '1/50',
      name: storyNft.name,
      quantity: 2,
      unitPrice: eth('1.19'),
      lineTotal: eth('2.38'),
      available: 12,
    },
  ],
  subtotal: eth('26.83'),
  discount: eth('0'),
  networkFee: eth('0.016'),
  total: eth('26.846'),
  coupon: null,
  issues: [],
  issuedAt: '2026-07-29T12:00:00.000Z',
  expiresAt: '2026-07-29T12:02:00.000Z',
};

/** Carteiras para stories (endereços do Figma). */
export const storyWallets: Wallet[] = [
  {
    id: 'w-primary',
    slot: 'primary',
    label: 'Principal',
    provider: 'metamask',
    address: '0xA91F3b5C7d9E0f1A2b3C4d5E6f7A8b9C0d1EE82C',
    network: 'ethereum',
    ensName: null,
    sameAsPrimary: false,
    updatedAt: '2026-07-29T12:00:00.000Z',
  },
  {
    id: 'w-secondary',
    slot: 'secondary',
    label: 'Reserva',
    provider: 'coinbase',
    address: '0x5B7e2D9c4A1f8E3b6C0d2F4a9B1c3E5d7F9a0B2C',
    network: 'polygon',
    ensName: 'nova.kurio.eth',
    sameAsPrimary: false,
    updatedAt: '2026-07-29T12:00:00.000Z',
  },
];
