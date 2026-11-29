import type { CATALOG_SORTS, CATALOG_TABS } from '@/app/search-params';

export type CatalogTabValue = (typeof CATALOG_TABS)[number];
export type CatalogSortValue = (typeof CATALOG_SORTS)[number];

export const CATALOG_TAB_LABELS: Record<CatalogTabValue, string> = {
  todos: 'Todos os NFTs',
  novos: 'Novos lançamentos',
  'em-alta': 'Em alta',
};

export const CATALOG_SORT_LABELS: Record<CatalogSortValue, string> = {
  recentes: 'Listados recentemente',
  'menor-preco': 'Menor preço',
  'maior-preco': 'Maior preço',
  populares: 'Mais populares',
};
