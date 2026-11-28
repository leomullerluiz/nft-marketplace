import { z } from 'zod';
import { compare, EthStringSchema } from '@/lib/eth';
import {
  FacetSchema,
  IdSchema,
  ImageRefSchema,
  IsoDateSchema,
  NetworkSchema,
  PageMetaSchema,
} from './common';
import { EvmAddressSchema } from './fields';

export const EditionIdSchema = z.enum(['1-1', '1-10', '1-50', 'open']);
export type EditionId = z.infer<typeof EditionIdSchema>;

export const EDITION_LABELS: Record<EditionId, string> = {
  '1-1': '1/1',
  '1-10': '1/10',
  '1-50': '1/50',
  open: 'ABERTA',
};

export const EditionSchema = z.object({
  id: EditionIdSchema,
  label: z.string().min(1),
  /** Tiragem total; `null` na edição aberta. */
  supply: z.number().int().positive().nullable(),
  available: z.number().int().min(0),
  maxPerOrder: z.number().int().min(1),
});
export type Edition = z.infer<typeof EditionSchema>;

export const CollectionRefSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
});
export type CollectionRef = z.infer<typeof CollectionRefSchema>;

export const RatingSchema = z.object({
  value: z.number().min(0).max(5),
  count: z.number().int().min(0),
});

/** Card do catálogo. `version` cresce a cada mudança (casa com `nft.updated`). */
export const NftSummarySchema = z
  .object({
    id: IdSchema,
    slug: z.string().min(1),
    name: z.string().min(1),
    tokenId: z.string().min(1),
    collection: CollectionRefSchema,
    network: NetworkSchema,
    image: ImageRefSchema,
    price: EthStringSchema,
    oldPrice: EthStringSchema.optional(),
    badge: z.literal('RARO').optional(),
    rating: RatingSchema,
    listedAt: IsoDateSchema,
    popularity: z.number().int().min(0),
    isNew: z.boolean(),
    isTrending: z.boolean(),
    version: z.number().int().positive(),
  })
  .refine((nft) => nft.oldPrice === undefined || compare(nft.oldPrice, nft.price) > 0, {
    message: 'oldPrice deve ser maior que price (preço promocional)',
    path: ['oldPrice'],
  });
export type NftSummary = z.infer<typeof NftSummarySchema>;

export const ReviewSchema = z.object({
  id: IdSchema,
  author: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(1),
  createdAt: IsoDateSchema,
});
export type Review = z.infer<typeof ReviewSchema>;

export const NftDetailSchema = NftSummarySchema.safeExtend({
  description: z.string().min(1),
  gallery: z.array(ImageRefSchema).min(1),
  editions: z.array(EditionSchema).min(1),
  attributes: z.array(z.object({ trait: z.string().min(1), value: z.string().min(1) })),
  contract: z.object({
    address: EvmAddressSchema,
    standard: z.enum(['ERC-721', 'ERC-1155']),
    verified: z.boolean(),
  }),
  copyright: z.string().min(1),
  creator: z.object({ name: z.string().min(1), handle: z.string().min(1) }),
  reviews: z.array(ReviewSchema),
});
export type NftDetail = z.infer<typeof NftDetailSchema>;

export const CatalogTabSchema = z.enum(['all', 'new', 'trending']);
export type CatalogTab = z.infer<typeof CatalogTabSchema>;

export const CatalogSortSchema = z.enum(['recent', 'price_asc', 'price_desc', 'popular']);
export type CatalogSort = z.infer<typeof CatalogSortSchema>;

export const CATALOG_PAGE_SIZE_MAX = 48;

/** Parâmetros de `GET /nfts` (a facade traduz a URL em pt-BR para isto). */
export const CatalogQuerySchema = z
  .object({
    q: z.string().trim().max(60).optional(),
    collections: z.array(z.string().min(1)).optional(),
    networks: z.array(NetworkSchema).optional(),
    minPrice: EthStringSchema.optional(),
    maxPrice: EthStringSchema.optional(),
    tab: CatalogTabSchema.optional(),
    sort: CatalogSortSchema.optional(),
    page: z.number().int().min(1).optional(),
    pageSize: z.number().int().min(1).max(CATALOG_PAGE_SIZE_MAX).optional(),
    exclude: z.string().min(1).optional(),
  })
  .refine(
    (q) =>
      q.minPrice === undefined || q.maxPrice === undefined || compare(q.minPrice, q.maxPrice) <= 0,
    { message: 'O preço mínimo não pode ser maior que o máximo', path: ['minPrice'] },
  );
export type CatalogQuery = z.infer<typeof CatalogQuerySchema>;

export const CatalogPageSchema = z.object({
  items: z.array(NftSummarySchema),
  meta: PageMetaSchema,
  facets: z.object({
    collections: z.array(FacetSchema),
    networks: z.array(FacetSchema),
    priceRange: z.object({ min: EthStringSchema, max: EthStringSchema }),
  }),
});
export type CatalogPage = z.infer<typeof CatalogPageSchema>;

/** `GET /nfts/featured`: NFT em destaque (sidebar) e artes do hero. */
export const FeaturedResponseSchema = z.object({
  featured: NftSummarySchema,
  hero: z.array(NftSummarySchema).min(1),
});
export type FeaturedResponse = z.infer<typeof FeaturedResponseSchema>;
