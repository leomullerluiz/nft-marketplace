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
import { createAppRouter } from '@/app/router';
import { ANONYMOUS_SESSION, type RouterSession } from '@/app/router-context';
import { getStoryQueryClient } from './with-query-client';

/**
 * TanStack Router não tem `MemoryRouter`; cada story ganha um router em memória.
 *
 * Parâmetros:
 * - `route`: caminho inicial (default `/`).
 * - `appRoutes: true`: usa o router real do app (stories de `Pages/`),
 *   exercitando loaders, guards, search params e navegação entre telas.
 * - `session`: sessão vista pelos guards e pelo header (default: visitante).
 *   Sem isso, a story é renderizada em qualquer caminho.
 */
export const withRouter: Decorator = (Story, ctx) => (
  <StoryRouter
    Story={Story}
    initialPath={(ctx.parameters.route as string | undefined) ?? '/'}
    appRoutes={ctx.parameters.appRoutes === true}
    session={(ctx.parameters.session as RouterSession | undefined) ?? ANONYMOUS_SESSION}
    queryClient={getStoryQueryClient(ctx.loaded)}
  />
);

/** Story atual: o router é criado uma vez, a story chega por contexto (args mudam). */
const CurrentStoryContext = createContext<ReactNode>(null);

function CurrentStory() {
  return useContext(CurrentStoryContext);
}

function createStoryRouter(
  initialPath: string,
  appRoutes: boolean,
  queryClient: QueryClient,
  session: RouterSession,
) {
  const history = createMemoryHistory({ initialEntries: [initialPath] });
  if (appRoutes) {
    return createAppRouter(queryClient, { history, session });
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
    context: { queryClient, session },
  });
}

interface StoryRouterProps {
  Story: ComponentType;
  initialPath: string;
  appRoutes: boolean;
  session: RouterSession;
  queryClient: QueryClient;
}

function StoryRouter({ Story, initialPath, appRoutes, session, queryClient }: StoryRouterProps) {
  const [router] = useState<AnyRouter>(() =>
    createStoryRouter(initialPath, appRoutes, queryClient, session),
  );

  return (
    <CurrentStoryContext.Provider value={<Story />}>
      <RouterProvider router={router} />
    </CurrentStoryContext.Provider>
  );
}
