import { queryOptions } from '@tanstack/react-query';
import type { CatalogQuery } from '@/contracts';
import { api } from '@/services/api';
import { rootKeys } from '../shared/keys';

export const catalogKeys = {
  all: [...rootKeys.public, 'nfts', 'list'] as const,
  list: (query: CatalogQuery) => [...rootKeys.public, 'nfts', 'list', query] as const,
  featured: [...rootKeys.public, 'nfts', 'featured'] as const,
};

export const catalogQueries = {
  /** `signal`: trocar de filtro aborta a requisição anterior (resposta obsoleta descartada). */
  list: (query: CatalogQuery) =>
    queryOptions({
      queryKey: catalogKeys.list(query),
      queryFn: ({ signal }) => api.nfts.list(query, signal),
    }),
};

export const featuredQueries = {
  /** NFT em destaque (sidebar) e artes do hero. */
  home: () =>
    queryOptions({
      queryKey: catalogKeys.featured,
      queryFn: ({ signal }) => api.nfts.featured(signal),
      staleTime: 5 * 60_000,
    }),
};
