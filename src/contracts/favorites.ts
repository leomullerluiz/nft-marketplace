import { z } from 'zod';
import { IdSchema } from './common';
import { NftSummarySchema } from './nfts';

/** `GET /me/favorites`. `PUT`/`DELETE /me/favorites/:nftId` respondem 204. */
export const FavoritesResponseSchema = z
  .object({
    nftIds: z.array(IdSchema),
    items: z.array(NftSummarySchema),
  })
  .refine((favorites) => favorites.items.every((nft) => favorites.nftIds.includes(nft.id)), {
    message: 'items contém NFT fora de nftIds',
    path: ['items'],
  });
export type FavoritesResponse = z.infer<typeof FavoritesResponseSchema>;
