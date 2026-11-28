import { createFileRoute, stripSearchParams } from '@tanstack/react-router';
import { CATALOG_SEARCH_DEFAULTS, catalogSearchSchema } from '@/app/search-params';
import { HomePage } from '@/pages/placeholders';

export const Route = createFileRoute('/')({
  validateSearch: catalogSearchSchema,
  // Valores padrão não aparecem na URL (`/` em vez de `/?aba=todos&pagina=1`).
  search: { middlewares: [stripSearchParams(CATALOG_SEARCH_DEFAULTS)] },
  staticData: { nav: 'inicio', mobileNavItem: 'inicio' },
  component: HomePage,
});
