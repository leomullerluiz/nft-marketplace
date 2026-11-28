import {
  NETWORK_LABELS,
  type CatalogPage,
  type CatalogQuery,
  type EditionId,
  type NftDetail,
  type NftSummary,
} from '@/contracts';
import { compare, type EthString } from '@/lib/eth';
import { COLLECTIONS } from '../../fixtures/catalog';
import { publish } from '../../socket/broadcaster';
import { nftUpdatedEvent } from '../../socket/events';
import { getDb, mutate } from '../database';

export const DEFAULT_PAGE_SIZE = 9;

/** Busca sem acento e sem caixa ("musica" acha "Música"). */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function getNft(idOrSlug: string): NftDetail | undefined {
  return getDb().nfts.find((nft) => nft.id === idOrSlug || nft.slug === idOrSlug);
}

export function toSummary(nft: NftDetail): NftSummary {
  return {
    id: nft.id,
    slug: nft.slug,
    name: nft.name,
    tokenId: nft.tokenId,
    collection: nft.collection,
    network: nft.network,
    image: nft.image,
    price: nft.price,
    ...(nft.oldPrice ? { oldPrice: nft.oldPrice } : {}),
    ...(nft.badge ? { badge: nft.badge } : {}),
    rating: nft.rating,
    listedAt: nft.listedAt,
    popularity: nft.popularity,
    isNew: nft.isNew,
    isTrending: nft.isTrending,
    version: nft.version,
  };
}

const SORTERS: Record<NonNullable<CatalogQuery['sort']>, (a: NftDetail, b: NftDetail) => number> = {
  recent: (a, b) => b.listedAt.localeCompare(a.listedAt),
  price_asc: (a, b) => compare(a.price, b.price),
  price_desc: (a, b) => compare(b.price, a.price),
  popular: (a, b) => b.popularity - a.popularity,
};

function facets(nfts: NftDetail[]): CatalogPage['facets'] {
  const prices = nfts.map((n) => n.price).sort(compare);
  return {
    collections: COLLECTIONS.map((c) => ({
      value: c.slug,
      label: c.name,
      count: nfts.filter((n) => n.collection.slug === c.slug).length,
    })),
    networks: (['ethereum', 'polygon', 'solana'] as const).map((network) => ({
      value: network,
      label: NETWORK_LABELS[network],
      count: nfts.filter((n) => n.network === network).length,
    })),
    priceRange: { min: prices[0] ?? ('0' as EthString), max: prices.at(-1) ?? ('0' as EthString) },
  };
}

/** Busca, filtros combináveis, aba, ordenação e paginação. Facetas são globais (como no Figma). */
export function queryCatalog(query: CatalogQuery, options: { empty?: boolean } = {}): CatalogPage {
  const all = getDb().nfts;
  const q = query.q ? normalize(query.q) : '';
  const filtered = options.empty
    ? []
    : all
        .filter(
          (nft) =>
            !q || normalize(`${nft.name} ${nft.collection.name} ${nft.creator.name}`).includes(q),
        )
        .filter(
          (nft) => !query.collections?.length || query.collections.includes(nft.collection.slug),
        )
        .filter((nft) => !query.networks?.length || query.networks.includes(nft.network))
        .filter((nft) => !query.minPrice || compare(nft.price, query.minPrice) >= 0)
        .filter((nft) => !query.maxPrice || compare(nft.price, query.maxPrice) <= 0)
        .filter((nft) => query.tab !== 'new' || nft.isNew)
        .filter((nft) => query.tab !== 'trending' || nft.isTrending)
        .filter((nft) => nft.id !== query.exclude);

  const sorter = SORTERS[query.sort ?? 'recent'];
  const sorted = [...filtered].sort((a, b) => sorter(a, b) || a.id.localeCompare(b.id));
  const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
  const page = query.page ?? 1;
  const start = (page - 1) * pageSize;

  return {
    items: sorted.slice(start, start + pageSize).map(toSummary),
    meta: { page, pageSize, total: sorted.length, totalPages: Math.ceil(sorted.length / pageSize) },
    facets: facets(all),
  };
}

export interface NftPatch {
  price?: EthString;
  editions?: Array<{ id: EditionId; available: number }>;
}

/**
 * Altera preço e/ou estoque, incrementa a versão e publica `nft.updated`.
 * Único caminho de mudança de NFT: REST e eventos não divergem.
 */
export function updateNft(id: string, patch: NftPatch): NftDetail {
  const { nft, previousPrice } = mutate((db) => {
    const target = db.nfts.find((n) => n.id === id || n.slug === id);
    if (!target) throw new Error(`NFT inexistente: ${id}`);
    const before = target.price;
    if (patch.price) target.price = patch.price;
    for (const change of patch.editions ?? []) {
      const edition = target.editions.find((e) => e.id === change.id);
      if (edition) edition.available = Math.max(0, change.available);
    }
    target.version += 1;
    return { nft: target, previousPrice: before };
  });
  publish(nftUpdatedEvent(nft, previousPrice));
  return nft;
}

/** Reserva (delta negativo) ou devolve estoque de uma edição. */
export function adjustAvailability(nftId: string, editionId: EditionId, delta: number): NftDetail {
  const nft = getNft(nftId);
  const edition = nft?.editions.find((e) => e.id === editionId);
  if (!nft || !edition) throw new Error(`Edição inexistente: ${nftId}/${editionId}`);
  return updateNft(nft.id, { editions: [{ id: editionId, available: edition.available + delta }] });
}
