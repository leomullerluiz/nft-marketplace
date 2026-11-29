import { useQuery } from '@tanstack/react-query';
import type { NftSummary } from '@/contracts';
import { catalogQueries } from '../catalog/catalog.queries';

/** "Mais desta coleção": até 5 da mesma coleção, sem o NFT atual. */
export function useRelatedNfts(nft: Pick<NftSummary, 'id' | 'collection'> | undefined): {
  items: NftSummary[];
  isLoading: boolean;
} {
  const result = useQuery({
    ...catalogQueries.list({
      collections: nft ? [nft.collection.slug] : [],
      exclude: nft?.id,
      page: 1,
      pageSize: 5,
    }),
    enabled: Boolean(nft),
    meta: { silent: true },
  });
  return { items: result.data?.items ?? [], isLoading: result.isPending && Boolean(nft) };
}

/** Sugestões para o 404 do NFT: os primeiros do catálogo. */
export function useNftSuggestions(): NftSummary[] {
  const result = useQuery({
    ...catalogQueries.list({ page: 1, pageSize: 4, sort: 'popular' }),
    meta: { silent: true },
  });
  return result.data?.items ?? [];
}

/** "Colecionadores também viram" (carrinho): os 5 em alta. */
export function useTrendingNfts(): { items: NftSummary[]; isLoading: boolean } {
  const result = useQuery({
    ...catalogQueries.list({ tab: 'trending', page: 1, pageSize: 5 }),
    meta: { silent: true },
  });
  return { items: result.data?.items ?? [], isLoading: result.isPending };
}
