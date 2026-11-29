import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { catalogSearchSchema } from '@/app/search-params';
import type { CatalogPage, CatalogQuery, Facet, Network, NftSummary, PageMeta } from '@/contracts';
import { announce } from '@/lib/announce';
import type { EthString } from '@/lib/eth';
import { useMediaQuery } from '@/lib/use-media-query';
import { toFacadeState, type Facade } from '../shared/view-state';
import { catalogQueries } from './catalog.queries';
import {
  catalogPageSize,
  toCatalogQuery,
  WIDE_QUERY,
  type CatalogUrlSort,
  type CatalogUrlState,
  type CatalogUrlTab,
} from './catalog-url';
import {
  CLEAR_FILTERS_PATCH,
  countActiveFilters,
  toggleValue,
  updateSearch,
  type CatalogPatch,
} from './update-search';

export const SEARCH_DEBOUNCE_MS = 300;

export interface CatalogFacets {
  collections: Facet[];
  networks: Facet[];
  priceRange: { min: EthString; max: EthString };
}

export interface CatalogFacade extends Facade<CatalogPage> {
  /** Estado atual da URL, validado e tipado. */
  query: CatalogUrlState;
  /** Consulta enviada à API (página e tamanho incluídos). */
  apiQuery: CatalogQuery;
  items: NftSummary[];
  meta: PageMeta | undefined;
  facets: CatalogFacets | undefined;
  /** Digitação: aplica após 300ms sem teclar, sem empilhar histórico. */
  setSearch(text: string): void;
  /** Enter/limpar: aplica na hora. */
  submitSearch(text: string): void;
  toggleCollection(slug: string): void;
  toggleNetwork(network: Network): void;
  setPriceRange(min?: EthString, max?: EthString): void;
  setTab(tab: CatalogUrlTab): void;
  setSort(sort: CatalogUrlSort): void;
  goToPage(page: number): void;
  clearFilters(): void;
  /** Filtros da barra lateral ativos (botão "Filtros (n)"). */
  activeFilterCount: number;
}

function resultsMessage(total: number): string {
  if (total === 0) return 'Nenhum NFT encontrado';
  return total === 1 ? '1 NFT encontrado' : `${total} NFTs encontrados`;
}

/** Idle quando disponível; senão, um pequeno atraso. */
function whenIdle(callback: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(callback, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(callback, 200);
  return () => clearTimeout(id);
}

/**
 * Catálogo da Início: estado na URL, consulta com dados anteriores mantidos
 * durante a troca de filtro, respostas obsoletas abortadas, correção de página
 * inexistente, anúncio de resultados e prefetch da próxima página.
 */
export function useCatalogFacade(): CatalogFacade {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  // `strict: false`: a Início também aparece ao fundo de /entrar e /cadastro.
  const rawSearch = useSearch({ strict: false });
  const query = useMemo(() => catalogSearchSchema.parse(rawSearch), [rawSearch]);
  const apiQuery = useMemo(() => toCatalogQuery(query, catalogPageSize(wide)), [query, wide]);

  const result = useQuery({
    ...catalogQueries.list(apiQuery),
    placeholderData: keepPreviousData,
  });
  const facade = toFacadeState(result, (page) => page.meta.total === 0);
  const meta = result.data?.meta;

  const apply = useCallback(
    (patch: CatalogPatch, options: { replace?: boolean } = {}) =>
      void navigate({
        to: '/',
        search: (prev) => updateSearch(catalogSearchSchema.parse(prev), patch),
        hash: (prev) => prev ?? '',
        replace: options.replace,
        // Filtrar não rola a página para o topo.
        resetScroll: false,
        hashScrollIntoView: false,
      }),
    [navigate],
  );

  // Busca com debounce.
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(searchTimer.current), []);
  const submitSearch = useCallback(
    (text: string) => {
      clearTimeout(searchTimer.current);
      apply({ busca: text.trim() || undefined });
    },
    [apply],
  );
  const setSearch = useCallback(
    (text: string) => {
      clearTimeout(searchTimer.current);
      searchTimer.current = setTimeout(
        () => apply({ busca: text.trim() || undefined }, { replace: true }),
        SEARCH_DEBOUNCE_MS,
      );
    },
    [apply],
  );

  // Página além do fim (link antigo): vai para a última, sem empilhar histórico.
  useEffect(() => {
    if (!meta || result.isPlaceholderData) return;
    if (meta.totalPages > 0 && query.pagina > meta.totalPages) {
      apply({ pagina: meta.totalPages }, { replace: true });
    }
  }, [meta, query.pagina, result.isPlaceholderData, apply]);

  // "60 NFTs encontrados" a cada novo resultado (não na primeira carga).
  const keyHash = JSON.stringify(apiQuery);
  const firstKey = useRef(keyHash);
  const total = result.isPlaceholderData ? undefined : meta?.total;
  useEffect(() => {
    if (total === undefined || keyHash === firstKey.current) return;
    announce(resultsMessage(total));
  }, [total, keyHash]);

  // Próxima página em segundo plano, quando o navegador estiver ocioso.
  const totalPages = result.isPlaceholderData ? undefined : meta?.totalPages;
  useEffect(() => {
    const page = apiQuery.page ?? 1;
    if (totalPages === undefined || page >= totalPages) return;
    return whenIdle(() => {
      void queryClient.prefetchQuery(catalogQueries.list({ ...apiQuery, page: page + 1 }));
    });
  }, [apiQuery, totalPages, queryClient]);

  return {
    ...facade,
    // Só a troca de resultado (dados anteriores em tela) conta como "atualizando";
    // refetch em segundo plano dos mesmos dados não esmaece a grade.
    isRefreshing: result.isPlaceholderData && result.isFetching,
    query,
    apiQuery,
    items: result.data?.items ?? [],
    meta,
    facets: result.data?.facets,
    setSearch,
    submitSearch,
    toggleCollection: (slug) => apply({ colecoes: toggleValue(query.colecoes, slug) }),
    toggleNetwork: (network) => apply({ redes: toggleValue(query.redes, network) }),
    setPriceRange: (min, max) => apply({ min, max }),
    setTab: (aba) => apply({ aba }),
    setSort: (ordem) => apply({ ordem }),
    goToPage: (pagina) => apply({ pagina }),
    clearFilters: () => {
      clearTimeout(searchTimer.current);
      apply(CLEAR_FILTERS_PATCH);
    },
    activeFilterCount: countActiveFilters(query),
  };
}
