import { createFileRoute, stripSearchParams } from '@tanstack/react-router';
import { CATALOG_SEARCH_DEFAULTS, catalogSearchSchema } from '@/app/search-params';
// Módulos específicos (não o índice): o loader fica no bundle inicial.
import { catalogPageSize, toCatalogQuery } from '@/facades/catalog/catalog-url';
import { catalogQueries, featuredQueries } from '@/facades/catalog/catalog.queries';
import { HomePage } from '@/pages/home/home-page';

export const Route = createFileRoute('/')({
  validateSearch: catalogSearchSchema,
  // Valores padrão não aparecem na URL (`/` em vez de `/?aba=todos&pagina=1`).
  search: { middlewares: [stripSearchParams(CATALOG_SEARCH_DEFAULTS)] },
  loaderDeps: ({ search }) => search,
  // Prefetch sem bloquear a navegação: a primeira carga mostra skeletons e a
  // troca de filtro mantém a grade anterior (a facade cuida dos estados).
  loader: ({ context, deps }) => {
    void context.queryClient.prefetchQuery(
      catalogQueries.list(toCatalogQuery(deps, catalogPageSize())),
    );
    void context.queryClient.prefetchQuery(featuredQueries.home());
  },
  staticData: { nav: 'inicio', mobileNavItem: 'inicio' },
  component: HomePage,
});
