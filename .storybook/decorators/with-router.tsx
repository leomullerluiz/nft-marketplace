import type { QueryClient } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  type AnyRouter,
} from '@tanstack/react-router';
import type { Decorator } from '@storybook/react-vite';
import { createContext, useContext, useState, type ComponentType, type ReactNode } from 'react';
import { routeTree as appRouteTree } from '@/routeTree.gen';
import { getStoryQueryClient } from './with-query-client';

/**
 * TanStack Router não tem `MemoryRouter`; cada story ganha um router em memória.
 *
 * Parâmetros:
 * - `route`: caminho inicial (default `/`).
 * - `appRoutes: true`: usa a árvore real de rotas do app (stories de `Pages/`),
 *   exercitando loaders, search params e navegação entre telas.
 *   Sem isso, a story é renderizada em qualquer caminho.
 */
export const withRouter: Decorator = (Story, ctx) => (
  <StoryRouter
    Story={Story}
    initialPath={(ctx.parameters.route as string | undefined) ?? '/'}
    appRoutes={ctx.parameters.appRoutes === true}
    queryClient={getStoryQueryClient(ctx.loaded)}
  />
);

/** Story atual: o router é criado uma vez, a story chega por contexto (args mudam). */
const CurrentStoryContext = createContext<ReactNode>(null);

function CurrentStory() {
  return useContext(CurrentStoryContext);
}

function createStoryRouter(initialPath: string, appRoutes: boolean, queryClient: QueryClient) {
  const history = createMemoryHistory({ initialEntries: [initialPath] });
  if (appRoutes) {
    return createRouter({ routeTree: appRouteTree, history, context: { queryClient } });
  }
  const rootRoute = createRootRoute({ component: CurrentStory });
  // Rota coringa: a story aparece em qualquer caminho, sem tela de 404.
  const anyPath = createRoute({
    getParentRoute: () => rootRoute,
    path: '$',
    component: () => null,
  });
  return createRouter({
    routeTree: rootRoute.addChildren([anyPath]),
    history,
    context: { queryClient },
  });
}

interface StoryRouterProps {
  Story: ComponentType;
  initialPath: string;
  appRoutes: boolean;
  queryClient: QueryClient;
}

function StoryRouter({ Story, initialPath, appRoutes, queryClient }: StoryRouterProps) {
  const [router] = useState<AnyRouter>(() =>
    createStoryRouter(initialPath, appRoutes, queryClient),
  );

  return (
    <CurrentStoryContext.Provider value={<Story />}>
      <RouterProvider router={router} />
    </CurrentStoryContext.Provider>
  );
}
