import type { QueryClient } from '@tanstack/react-query';
import type { CatalogPage, FeaturedResponse, NftSummary, NftUpdatedEvent } from '@/contracts';
import { catalogKeys } from './catalog.queries';

const patchSummary = (nft: NftSummary, event: NftUpdatedEvent): NftSummary =>
  nft.id === event.resource.id && nft.version < event.version
    ? { ...nft, price: event.data.price, version: event.version }
    : nft;

/**
 * `nft.updated` no catálogo: atualiza preço e versão do NFT em todas as páginas
 * em cache (e no destaque), sem refetch. Versão igual ou menor não regride.
 */
export function applyNftUpdatedToCatalog(queryClient: QueryClient, event: NftUpdatedEvent): void {
  queryClient.setQueriesData<CatalogPage>({ queryKey: catalogKeys.all }, (page) => {
    if (!page || !page.items.some((item) => item.id === event.resource.id)) return page;
    return { ...page, items: page.items.map((item) => patchSummary(item, event)) };
  });
  queryClient.setQueryData<FeaturedResponse>(catalogKeys.featured, (featured) =>
    featured
      ? {
          featured: patchSummary(featured.featured, event),
          hero: featured.hero.map((item) => patchSummary(item, event)),
        }
      : featured,
  );
}
