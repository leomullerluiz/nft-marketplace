import { useQuery } from '@tanstack/react-query';
import type { FeaturedResponse } from '@/contracts';
import { toFacadeState, type Facade } from '../shared/view-state';
import { featuredQueries } from './catalog.queries';

/** Artes do hero e NFT em destaque da barra lateral (`GET /nfts/featured`). */
export function useFeaturedFacade(): Facade<FeaturedResponse> {
  return toFacadeState(useQuery({ ...featuredQueries.home(), meta: { silent: true } }));
}
