/**
 * Providers de teste: QueryClient + router TanStack em memória, com o
 * conteúdo do teste renderizado em qualquer rota (mesma ideia do decorator
 * do Storybook). O router é carregado antes do render, então o conteúdo
 * aparece já no primeiro render.
 */
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  type AnyRouter,
} from '@tanstack/react-router';
import { createContext, useContext, type ReactNode } from 'react';
import type { User } from '@/contracts';
import { RealtimeContext, type RealtimeRuntime } from '@/facades/realtime';
import { configureSessionBridge } from '@/services/http';
import { createTestQueryClient } from './query-client';

export interface ProviderOptions {
  /** Caminho inicial do router em memória (default `/`). */
  route?: string;
  /**
   * Simula usuário autenticado: o token vai nas requisições e, com `user`, a
   * sessão fica no contexto do router (facades que dependem do usuário).
   */
  session?: { token: string; user?: User };
  queryClient?: QueryClient;
  /** Tempo real falso (cliente com `subscribe`), para facades que assinam eventos. */
  realtime?: RealtimeRuntime;
}

const ContentContext = createContext<ReactNode>(null);

function Content() {
  return useContext(ContentContext);
}

export interface TestProviders {
  queryClient: QueryClient;
  router: AnyRouter;
  Wrapper: (props: { children: ReactNode }) => ReactNode;
}

export async function createTestProviders(options: ProviderOptions = {}): Promise<TestProviders> {
  const queryClient = options.queryClient ?? createTestQueryClient();
  if (options.session) {
    const { token } = options.session;
    configureSessionBridge({ getToken: () => token });
  }

  const rootRoute = createRootRoute({ component: Content });
  const anyPath = createRoute({
    getParentRoute: () => rootRoute,
    path: '$',
    component: () => null,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([anyPath]),
    history: createMemoryHistory({ initialEntries: [options.route ?? '/'] }),
    context: {
      queryClient,
      session: options.session?.user
        ? { status: 'authenticated' as const, user: options.session.user }
        : { status: 'anonymous' as const, user: null },
    },
  });
  await router.load();

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <RealtimeContext.Provider value={options.realtime ?? null}>
          <ContentContext.Provider value={children}>
            <RouterProvider router={router} />
          </ContentContext.Provider>
        </RealtimeContext.Provider>
      </QueryClientProvider>
    );
  }

  return { queryClient, router, Wrapper };
}
