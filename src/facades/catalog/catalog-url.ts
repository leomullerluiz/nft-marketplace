/**
 * URL do catálogo (pt-BR) ↔ `CatalogQuery` da API. Funções puras: a mesma
 * URL gera sempre a mesma consulta (listas sem duplicatas e ordenadas), então
 * a query key do React Query é estável.
 */
import { CATALOG_SEARCH_DEFAULTS, type CatalogSearch } from '@/app/search-params';
import type { CatalogQuery, CatalogSort, CatalogTab, Network } from '@/contracts';
import { compare, type EthString } from '@/lib/eth';
import { matchesMedia } from '@/lib/use-media-query';

export type CatalogUrlState = CatalogSearch;
export type CatalogUrlTab = CatalogSearch['aba'];
export type CatalogUrlSort = CatalogSearch['ordem'];

export const TAB_TO_API: Record<CatalogUrlTab, CatalogTab> = {
  todos: 'all',
  novos: 'new',
  'em-alta': 'trending',
};

export const SORT_TO_API: Record<CatalogUrlSort, CatalogSort> = {
  recentes: 'recent',
  'menor-preco': 'price_asc',
  'maior-preco': 'price_desc',
  populares: 'popular',
};

const invert = <K extends string, V extends string>(map: Record<K, V>) =>
  Object.fromEntries(Object.entries(map).map(([key, value]) => [value, key])) as Record<V, K>;

const API_TO_TAB = invert(TAB_TO_API);
const API_TO_SORT = invert(SORT_TO_API);

/** 3×3 no desktop/tablet (Figma); 10 no mobile (grade de 2 colunas). */
export const CATALOG_PAGE_SIZE = { wide: 9, mobile: 10 } as const;
export const WIDE_QUERY = '(min-width: 768px)';

export function catalogPageSize(wide = matchesMedia(WIDE_QUERY)): number {
  return wide ? CATALOG_PAGE_SIZE.wide : CATALOG_PAGE_SIZE.mobile;
}

const sortedUnique = <T extends string>(values: readonly T[]): T[] =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b));

/** Estado da URL → consulta da API (padrões omitidos, listas ordenadas). */
export function toCatalogQuery(state: CatalogUrlState, pageSize: number): CatalogQuery {
  const query: CatalogQuery = { page: state.pagina, pageSize };
  if (state.busca) query.q = state.busca;
  if (state.colecoes.length) query.collections = sortedUnique(state.colecoes);
  if (state.redes.length) query.networks = sortedUnique<Network>(state.redes);

  let min: EthString | undefined = state.min;
  let max: EthString | undefined = state.max;
  // Link editado à mão com min > max: inverte em vez de quebrar a consulta.
  if (min && max && compare(min, max) > 0) [min, max] = [max, min];
  if (min) query.minPrice = min;
  if (max) query.maxPrice = max;

  if (state.aba !== CATALOG_SEARCH_DEFAULTS.aba) query.tab = TAB_TO_API[state.aba];
  if (state.ordem !== CATALOG_SEARCH_DEFAULTS.ordem) query.sort = SORT_TO_API[state.ordem];
  return query;
}

/** Consulta da API → estado da URL (inverso de `toCatalogQuery`). */
export function fromCatalogQuery(query: CatalogQuery): CatalogUrlState {
  return {
    busca: query.q,
    colecoes: query.collections ? sortedUnique(query.collections) : [],
    redes: query.networks ? sortedUnique(query.networks) : [],
    min: query.minPrice,
    max: query.maxPrice,
    aba: query.tab ? API_TO_TAB[query.tab] : CATALOG_SEARCH_DEFAULTS.aba,
    ordem: query.sort ? API_TO_SORT[query.sort] : CATALOG_SEARCH_DEFAULTS.ordem,
    pagina: query.page ?? 1,
  };
}
