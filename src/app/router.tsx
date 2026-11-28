import type { QueryClient } from '@tanstack/react-query';
import {
  createRouter,
  parseSearchWith,
  stringifySearchWith,
  type RouterHistory,
} from '@tanstack/react-router';
import { NotFoundPage, RouteErrorPage } from '@/pages/not-found/not-found-page';
import { routeTree } from '@/routeTree.gen';
import { ANONYMOUS_SESSION, type RouterSession } from './router-context';
import { parseSearchValue, stringifySearchValue } from './search-params';

export interface AppRouterOptions {
  history?: RouterHistory;
  session?: RouterSession;
}

export function createAppRouter(queryClient: QueryClient, options: AppRouterOptions = {}) {
  return createRouter({
    routeTree,
    history: options.history,
    context: { queryClient, session: options.session ?? ANONYMOUS_SESSION },
    // Listas como CSV (`?colecoes=arte-digital,musica`), sem JSON na URL.
    parseSearch: parseSearchWith(parseSearchValue),
    stringifySearch: stringifySearchWith(stringifySearchValue),
    // Prefetch em hover/foco dos links; o React Query decide se o dado ainda vale.
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
    defaultNotFoundComponent: NotFoundPage,
    defaultErrorComponent: RouteErrorPage,
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
