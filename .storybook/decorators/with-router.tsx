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
import { createAppRouter, type AppRouter } from '@/app/router';
import { ANONYMOUS_SESSION, type RouterSession } from '@/app/router-context';
import { SessionProvider } from '@/app/session-provider';
import { createSessionRuntime } from '@/app/session-runtime';
import type { AuthResponse } from '@/contracts';
import type { SessionRuntime } from '@/facades/session';
import { getStoryAuth } from './with-login';
import { getStoryQueryClient } from './with-query-client';

/**
 * TanStack Router não tem `MemoryRouter`; cada story ganha um router em memória.
 *
 * Parâmetros:
 * - `route`: caminho inicial (default `/`).
 * - `appRoutes: true`: usa o router real do app (stories de `Pages/`),
 *   exercitando loaders, guards, search params e navegação entre telas.
 * - `session`: sessão vista pelos guards e pelo header (default: visitante).
 *   Com `appRoutes`, vira o estado inicial do `SessionProvider` (login,
 *   logout e expiração funcionam de verdade contra o MSW).
 *   Sem `appRoutes`, a story é renderizada em qualquer caminho.
 * - `loginAs: 'ana' | 'bruno'` (com `appRoutes`): sessão real, com token.
 */
export const withRouter: Decorator = (Story, ctx) => (
  <StoryRouter
    Story={Story}
    initialPath={(ctx.parameters.route as string | undefined) ?? '/'}
    appRoutes={ctx.parameters.appRoutes === true}
    session={(ctx.parameters.session as RouterSession | undefined) ?? ANONYMOUS_SESSION}
    queryClient={getStoryQueryClient(ctx.loaded)}
    auth={getStoryAuth(ctx.loaded)}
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
  auth: AuthResponse | undefined,
): { router: AnyRouter; session: SessionRuntime | null } {
  const history = createMemoryHistory({ initialEntries: [initialPath] });
  if (appRoutes) {
    const router: AppRouter = createAppRouter(queryClient, { history, session });
    return {
      router,
      session: createSessionRuntime(
        auth
          ? { queryClient, router, initialAuth: auth }
          : { queryClient, router, initialSession: session },
      ),
    };
  }
  const rootRoute = createRootRoute({ component: CurrentStory });
  // Rota coringa: a story aparece em qualquer caminho, sem tela de 404.
  const anyPath = createRoute({
    getParentRoute: () => rootRoute,
    path: '$',
    component: () => null,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([anyPath]),
    history,
    context: { queryClient, session },
  });
  return { router, session: null };
}

interface StoryRouterProps {
  Story: ComponentType;
  initialPath: string;
  appRoutes: boolean;
  session: RouterSession;
  queryClient: QueryClient;
  auth: AuthResponse | undefined;
}

function StoryRouter({
  Story,
  initialPath,
  appRoutes,
  session,
  queryClient,
  auth,
}: StoryRouterProps) {
  const [{ router, session: runtime }] = useState(() =>
    createStoryRouter(initialPath, appRoutes, queryClient, session, auth),
  );

  const content = <RouterProvider router={router} />;
  return (
    <CurrentStoryContext.Provider value={<Story />}>
      {runtime ? <SessionProvider runtime={runtime}>{content}</SessionProvider> : content}
    </CurrentStoryContext.Provider>
  );
}
