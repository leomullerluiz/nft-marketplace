import type { FavoritesResponse, NftSummary } from '@/contracts';

/**
 * Novo estado dos favoritos após favoritar/desfavoritar (sem mutar o anterior,
 * sem duplicar). Ao favoritar com o card em mãos, ele já entra na lista.
 */
export function applyToggle(
  previous: FavoritesResponse | undefined,
  nftId: string,
  next: boolean,
  summary?: NftSummary,
): FavoritesResponse {
  const nftIds = previous?.nftIds ?? [];
  const items = previous?.items ?? [];
  if (next) {
    return {
      nftIds: nftIds.includes(nftId) ? nftIds : [...nftIds, nftId],
      items: summary && !items.some((item) => item.id === nftId) ? [...items, summary] : items,
    };
  }
  return {
    nftIds: nftIds.filter((id) => id !== nftId),
    items: items.filter((item) => item.id !== nftId),
  };
}
