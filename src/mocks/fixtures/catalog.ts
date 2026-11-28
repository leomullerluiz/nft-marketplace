/**
 * Catálogo simulado gerado por semente: 60 NFTs em 9 coleções e 3 redes, com
 * os NFTs citados no Figma em posições fixas. Mesma semente → mesmo catálogo.
 */
import type { CollectionRef, Edition, EditionId, Network, NftDetail } from '@/contracts';
import { EDITION_LABELS } from '@/contracts';
import { add, eth, percentOf, type EthString } from '@/lib/eth';
import { createRandom, type Random } from '../utils/random';
import { nftArt } from './art';

export const COLLECTIONS: readonly CollectionRef[] = [
  { slug: 'arte-3d', name: 'Arte 3D' },
  { slug: 'arte-digital', name: 'Arte digital' },
  { slug: 'assinaturas', name: 'Assinaturas' },
  { slug: 'colecionaveis', name: 'Colecionáveis' },
  { slug: 'fotografia', name: 'Fotografia' },
  { slug: 'generativa', name: 'Generativa' },
  { slug: 'jogos', name: 'Jogos' },
  { slug: 'musica', name: 'Música' },
  { slug: 'utilidade', name: 'Utilidade' },
];

const NETWORKS: readonly Network[] = ['ethereum', 'polygon', 'solana'];

/** NFTs do Figma, com os valores que aparecem nas telas. */
const FIGMA_NFTS: Array<{
  name: string;
  collection: string;
  network: Network;
  price: string;
  oldPrice?: string;
  badge?: 'RARO';
}> = [
  { name: 'Emerald Ape #042', collection: 'arte-digital', network: 'ethereum', price: '1.19' },
  { name: 'Sage Nomad #009', collection: 'generativa', network: 'polygon', price: '0.84' },
  {
    name: 'Neon Vessel #552',
    collection: 'arte-3d',
    network: 'ethereum',
    price: '1.99',
    oldPrice: '2.29',
    badge: 'RARO',
  },
  { name: 'Cosmic Bloom #118', collection: 'arte-digital', network: 'solana', price: '2.45' },
  { name: 'Violet Nomad #314', collection: 'generativa', network: 'ethereum', price: '3.1' },
  { name: 'Ivory Baron #088', collection: 'colecionaveis', network: 'polygon', price: '5.6' },
  { name: 'Golden Beat #207', collection: 'musica', network: 'ethereum', price: '0.75' },
  { name: 'Golden Signal #160', collection: 'musica', network: 'polygon', price: '0.38' },
  // Extremos da faixa de preço do Figma (0,02 – 12,30 ETH).
  { name: 'Quiet Pixel #001', collection: 'utilidade', network: 'solana', price: '0.02' },
  {
    name: 'Titan Relic #777',
    collection: 'colecionaveis',
    network: 'ethereum',
    price: '12.3',
    badge: 'RARO',
  },
];

const ADJECTIVES = [
  'Amber',
  'Copper',
  'Lunar',
  'Velvet',
  'Solar',
  'Rustic',
  'Crimson',
  'Silent',
  'Wild',
  'Echo',
  'Prism',
  'Ember',
];
const NOUNS = [
  'Fox',
  'Garden',
  'Drifter',
  'Mask',
  'Harbor',
  'Totem',
  'Voyage',
  'Pulse',
  'Atlas',
  'Lantern',
  'Comet',
  'Rider',
];
const CREATORS = [
  { name: 'Ana Lima', handle: '@analima' },
  { name: 'Caio Rocha', handle: '@caiorocha' },
  { name: 'Lia Nakamura', handle: '@lianaka' },
  { name: 'Tomás Reis', handle: '@tomasreis' },
  { name: 'Iara Duarte', handle: '@iaraduarte' },
];
const REVIEWERS = ['Bruno', 'Clara', 'Diego', 'Elisa', 'Fábio', 'Gabi', 'Heitor'];
const COMMENTS = [
  'Arte impecável, a textura em alta resolução é incrível.',
  'Chegou na carteira em minutos. Recomendo.',
  'Uma das melhores peças da coleção.',
  'Detalhes que só aparecem com zoom. Vale cada ETH.',
  'Comprei a edição aberta e não me arrependo.',
];

export const TOTAL_NFTS = 60;
const BASE_DATE = Date.UTC(2026, 10, 1, 12);
const DAY = 86_400_000;

function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function randomPrice(random: Random): EthString {
  // Distribuição concentrada em valores baixos, como num marketplace real.
  const cents = Math.round(2 + random.next() ** 2.2 * 1100);
  return eth((cents / 100).toFixed(2).replace(/\.?0+$/, ''));
}

function editions(random: Random, soldOutChance: number): Edition[] {
  const make = (
    id: EditionId,
    supply: number | null,
    available: number,
    maxPerOrder: number,
  ): Edition => ({
    id,
    label: EDITION_LABELS[id],
    supply,
    available,
    maxPerOrder,
  });
  const oneOfOneSold = random.chance(0.4);
  const tenSold = random.chance(soldOutChance);
  return [
    make('1-1', 1, oneOfOneSold ? 0 : 1, 1),
    make('1-10', 10, tenSold ? 0 : random.int(1, 10), 2),
    make('1-50', 50, random.int(3, 50), 3),
    make('open', null, 999, 10),
  ];
}

export function createCatalog(seed: number): NftDetail[] {
  const random = createRandom(seed);
  const nfts: NftDetail[] = [];

  for (let index = 0; index < TOTAL_NFTS; index += 1) {
    const figma = FIGMA_NFTS[index];
    const number = String(random.int(1, 999)).padStart(3, '0');
    const name = figma?.name ?? `${random.pick(ADJECTIVES)} ${random.pick(NOUNS)} #${number}`;
    const slug = figma ? slugify(name) : `${slugify(name)}-${index}`;
    const collection =
      COLLECTIONS.find((c) => c.slug === figma?.collection) ??
      COLLECTIONS[index % COLLECTIONS.length]!;
    const network = figma?.network ?? NETWORKS[(index * 7 + random.int(0, 2)) % 3]!;
    const price = figma ? eth(figma.price) : randomPrice(random);
    const onSale = figma ? Boolean(figma.oldPrice) : index % 6 === 4;
    // Preço "de" da promoção: 20% acima do atual, com aritmética exata.
    const oldPrice = figma?.oldPrice
      ? eth(figma.oldPrice)
      : onSale
        ? add(price, percentOf(price, 2000))
        : undefined;
    const ratingCount = random.int(0, 40);
    const creator = random.pick(CREATORS);
    const art = (alt: string) => nftArt(random, alt);
    const tokenId = `#${String(index + 1).padStart(4, '0')}`;

    nfts.push({
      id: slug,
      slug,
      name,
      tokenId,
      collection,
      network,
      image: art(`Arte do NFT ${name}`),
      price,
      ...(oldPrice ? { oldPrice } : {}),
      ...((figma?.badge ?? (index % 7 === 3 ? 'RARO' : undefined))
        ? { badge: 'RARO' as const }
        : {}),
      rating: { value: Number((3.8 + random.next() * 1.2).toFixed(1)), count: ratingCount },
      listedAt: new Date(BASE_DATE - index * DAY - random.int(0, 20) * 3_600_000).toISOString(),
      popularity: random.int(10, 1000),
      isNew: false,
      isTrending: false,
      version: 1,
      description: `${name} faz parte da coleção ${collection.name}. Peça ${
        network === 'solana'
          ? 'cunhada na Solana'
          : `com contrato verificado na rede ${network === 'ethereum' ? 'Ethereum' : 'Polygon'}`
      }, criada por ${creator.name}.`,
      gallery: [1, 2, 3, 4].map((n) => art(`Arte do NFT ${name}, variação ${n} de 4`)),
      editions: editions(random, 0.2),
      attributes: [
        { trait: 'Fundo', value: random.pick(['Cobre', 'Ink', 'Âmbar', 'Coral', 'Esmeralda']) },
        { trait: 'Série', value: name.includes('Ape') ? 'Kurio Apes' : collection.name },
        { trait: 'Raridade', value: random.pick(['Comum', 'Incomum', 'Rara', 'Lendária']) },
      ],
      contract: {
        address: `0x${random.hex(40)}`,
        standard: index % 5 === 0 ? 'ERC-1155' : 'ERC-721',
        verified: true,
      },
      copyright: `© 2026 ${creator.name}. Licença de uso pessoal e exibição.`,
      creator,
      reviews: Array.from({ length: Math.min(ratingCount, 5) }, (_, n) => ({
        id: `${slug}-review-${n + 1}`,
        author: random.pick(REVIEWERS),
        rating: random.int(4, 5),
        comment: random.pick(COMMENTS),
        createdAt: new Date(BASE_DATE - (n + 1) * 3 * DAY).toISOString(),
      })),
    });
  }

  // Emerald Ape do Figma: 1/1 esgotada, 1/50 disponível (edição selecionada nas telas).
  const emerald = nfts[0]!;
  emerald.editions = [
    { id: '1-1', label: '1/1', supply: 1, available: 0, maxPerOrder: 1 },
    { id: '1-10', label: '1/10', supply: 10, available: 4, maxPerOrder: 2 },
    { id: '1-50', label: '1/50', supply: 50, available: 12, maxPerOrder: 3 },
    { id: 'open', label: 'ABERTA', supply: null, available: 999, maxPerOrder: 10 },
  ];
  emerald.rating = { value: 4.8, count: 19 };
  emerald.contract = {
    address: '0x7A42000000000000000000000000000000019E8a',
    standard: 'ERC-721',
    verified: true,
  };

  // "Novos" = 12 listados mais recentemente; "Em alta" = 12 mais populares.
  [...nfts]
    .sort((a, b) => b.listedAt.localeCompare(a.listedAt))
    .slice(0, 12)
    .forEach((n) => (n.isNew = true));
  [...nfts]
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 12)
    .forEach((n) => (n.isTrending = true));
  return nfts;
}
