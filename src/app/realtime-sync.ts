import type { QueryClient } from '@tanstack/react-query';
import type { CatalogPage, FeaturedResponse, NftDetail } from '@/contracts';
import type { RealtimeClient } from '@/realtime';

/** Após reconectar: o REST é a fonte da verdade para o que está na tela. */
export function reconcile(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({
    refetchType: 'active',
    predicate: ({ queryKey }) =>
      (queryKey[0] === 'public' && queryKey[1] === 'nfts') ||
      queryKey[0] === 'cart' ||
      (queryKey[0] === 'private' && queryKey[2] === 'orders'),
  });
}

/** Versões vindas do REST elevam o piso do controle de versão. */
export function observeRestVersions(client: RealtimeClient, queryClient: QueryClient): () => void {
  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    const [root, domain, kind] = event.query.queryKey as unknown[];
    if (root !== 'public' || domain !== 'nfts') return;
    const data = event.query.state.data;
    const observe = (nft: { id: string; version: number }) =>
      client.observeVersion(`nft:${nft.id}`, nft.version);
    if (kind === 'detail') observe(data as NftDetail);
    else if (kind === 'list') (data as CatalogPage).items.forEach(observe);
    else if (kind === 'featured') {
      const featured = data as FeaturedResponse;
      [featured.featured, ...featured.hero].forEach(observe);
    }
  });
}
