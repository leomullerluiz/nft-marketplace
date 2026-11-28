import { CatalogQuerySchema, type FeaturedResponse } from '@/contracts';
import { addFavorite, listFavorites, removeFavorite } from '../db/repositories/favorites';
import { getNft, queryCatalog, toSummary } from '../db/repositories/catalog';
import { getDb } from '../db/database';
import { MockHttpError, validationError } from '../utils/http-error';
import { noContent, ok, route } from './route';

/** Query string → `CatalogQuery` (listas em CSV, números convertidos). */
function parseCatalogQuery(params: URLSearchParams) {
  const list = (key: string) => params.get(key)?.split(',').filter(Boolean);
  const int = (key: string) => (params.has(key) ? Number(params.get(key)) : undefined);
  const raw = {
    q: params.get('q') ?? undefined,
    collections: list('collections'),
    networks: list('networks'),
    minPrice: params.get('minPrice') ?? undefined,
    maxPrice: params.get('maxPrice') ?? undefined,
    tab: params.get('tab') ?? undefined,
    sort: params.get('sort') ?? undefined,
    page: int('page'),
    pageSize: int('pageSize'),
    exclude: params.get('exclude') ?? undefined,
  };
  const result = CatalogQuerySchema.safeParse(raw);
  if (!result.success) throw validationError(result.error);
  return result.data;
}

const FEATURED_ID = 'neon-vessel-552';
const HERO_IDS = ['emerald-ape-042', 'cosmic-bloom-118', 'golden-beat-207'];

export const catalogHandlers = [
  route('get', '/nfts', (ctx) =>
    ok(queryCatalog(parseCatalogQuery(ctx.url.searchParams), { empty: ctx.empty })),
  ),

  // Antes de /nfts/:id (o MSW usa o primeiro handler que casar).
  route('get', '/nfts/featured', () => {
    const featured = getNft(FEATURED_ID) ?? getDb().nfts[0]!;
    const hero = HERO_IDS.flatMap((id) => getNft(id) ?? []);
    const body: FeaturedResponse = {
      featured: toSummary(featured),
      hero: (hero.length ? hero : getDb().nfts.slice(0, 3)).map(toSummary),
    };
    return ok(body);
  }),

  route('get', '/nfts/:id', (ctx) => {
    const nft = getNft(ctx.params.id!);
    if (!nft) throw new MockHttpError('NFT_NOT_FOUND');
    return ok(nft);
  }),

  route('get', '/me/favorites', (ctx) => ok(listFavorites(ctx.requireUser().id))),

  route('put', '/me/favorites/:nftId', (ctx) => {
    addFavorite(ctx.requireUser().id, ctx.params.nftId!);
    return noContent();
  }),

  route('delete', '/me/favorites/:nftId', (ctx) => {
    removeFavorite(ctx.requireUser().id, ctx.params.nftId!);
    return noContent();
  }),
];
