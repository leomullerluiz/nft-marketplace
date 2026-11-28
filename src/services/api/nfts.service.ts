import {
  CatalogPageSchema,
  FeaturedResponseSchema,
  NftDetailSchema,
  type CatalogPage,
  type CatalogQuery,
  type FeaturedResponse,
  type NftDetail,
} from '@/contracts';
import { http, parseResponse } from '../http';

/**
 * Parâmetros de `GET /nfts` em query string: listas viram CSV
 * (`collections=arte-digital,musica`), vazios são omitidos e as listas são
 * ordenadas para a mesma consulta gerar sempre a mesma URL.
 */
export function serializeCatalogQuery(query: CatalogQuery): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length > 0) params[key] = [...value].sort().join(',');
      continue;
    }
    params[key] = String(value);
  }
  return params;
}

export const nftsService = {
  list: (query: CatalogQuery, signal?: AbortSignal): Promise<CatalogPage> =>
    http
      .get('/nfts', { params: serializeCatalogQuery(query), signal })
      .then((r) => parseResponse(CatalogPageSchema, r.data, 'GET /nfts')),

  getById: (id: string, signal?: AbortSignal): Promise<NftDetail> =>
    http
      .get(`/nfts/${encodeURIComponent(id)}`, { signal })
      .then((r) => parseResponse(NftDetailSchema, r.data, 'GET /nfts/:id')),

  featured: (signal?: AbortSignal): Promise<FeaturedResponse> =>
    http
      .get('/nfts/featured', { signal })
      .then((r) => parseResponse(FeaturedResponseSchema, r.data, 'GET /nfts/featured')),
};
