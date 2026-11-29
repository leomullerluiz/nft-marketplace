/**
 * Regras de mudança do estado do catálogo na URL. Qualquer mudança de
 * filtro, busca, aba ou ordem volta para a página 1; mudar de página mantém
 * todo o resto.
 */
import { CATALOG_SEARCH_DEFAULTS } from '@/app/search-params';
import type { CatalogUrlState } from './catalog-url';

export type CatalogPatch = Partial<CatalogUrlState>;

export function updateSearch(prev: CatalogUrlState, patch: CatalogPatch): CatalogUrlState {
  const onlyPage = Object.keys(patch).every((key) => key === 'pagina');
  return {
    ...prev,
    ...patch,
    pagina: onlyPage ? (patch.pagina ?? prev.pagina) : 1,
  };
}

/** Adiciona se ausente, remove se presente. */
export function toggleValue<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** "Limpar filtros": busca, coleções, redes e preço. Aba e ordem continuam. */
export const CLEAR_FILTERS_PATCH: CatalogPatch = {
  busca: undefined,
  colecoes: CATALOG_SEARCH_DEFAULTS.colecoes,
  redes: CATALOG_SEARCH_DEFAULTS.redes,
  min: undefined,
  max: undefined,
};

/** Filtros da barra lateral ativos (a faixa de preço conta como um; a busca não). */
export function countActiveFilters(state: CatalogUrlState): number {
  return (
    state.colecoes.length +
    state.redes.length +
    (state.min !== undefined || state.max !== undefined ? 1 : 0)
  );
}
