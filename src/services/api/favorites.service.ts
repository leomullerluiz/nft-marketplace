import { FavoritesResponseSchema, type FavoritesResponse } from '@/contracts';
import { http, parseResponse } from '../http';

export const favoritesService = {
  list: (signal?: AbortSignal): Promise<FavoritesResponse> =>
    http
      .get('/me/favorites', { signal })
      .then((r) => parseResponse(FavoritesResponseSchema, r.data, 'GET /me/favorites')),

  /** Idempotente: favoritar duas vezes não duplica. */
  add: (nftId: string): Promise<void> =>
    http.put(`/me/favorites/${encodeURIComponent(nftId)}`).then(() => undefined),

  remove: (nftId: string): Promise<void> =>
    http.delete(`/me/favorites/${encodeURIComponent(nftId)}`).then(() => undefined),
};
