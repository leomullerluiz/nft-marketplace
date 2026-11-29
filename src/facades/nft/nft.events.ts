import type { QueryClient } from '@tanstack/react-query';
import type { NftDetail, NftUpdatedEvent } from '@/contracts';
import { nftKeys } from './nft.queries';

export interface DetailChange {
  /** O detalhe está aberto (query com observadores). */
  open: boolean;
  name: string | null;
  /** Edições que acabaram de esgotar ("1/50"). */
  soldOut: string[];
}

/**
 * `nft.updated` no detalhe: preço, disponibilidade por edição e versão, só se
 * o evento for mais novo que o cache.
 */
export function applyNftUpdatedToDetail(
  queryClient: QueryClient,
  event: NftUpdatedEvent,
): DetailChange {
  const queryKey = nftKeys.detail(event.resource.id);
  const query = queryClient.getQueryCache().find<NftDetail>({ queryKey, exact: true });
  const before = query?.state.data;
  const change: DetailChange = {
    open: (query?.getObserversCount() ?? 0) > 0,
    name: before?.name ?? null,
    soldOut: [],
  };
  if (!before || before.version >= event.version) return change;

  const available = new Map(event.data.editions.map((edition) => [edition.id, edition.available]));
  const editions = before.editions.map((edition) => {
    const next = available.get(edition.id);
    if (next === undefined) return edition;
    if (edition.available > 0 && next === 0) change.soldOut.push(edition.label);
    return { ...edition, available: next };
  });
  queryClient.setQueryData<NftDetail>(queryKey, {
    ...before,
    price: event.data.price,
    version: event.version,
    editions,
  });
  return change;
}
