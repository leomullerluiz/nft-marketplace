/**
 * Sessão de teste sem router: controller real (MSW node) com um navegador
 * falso, para testar facade e controller isolados das rotas.
 */
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import {
  createSessionController,
  createSessionStore,
  SessionRuntimeContext,
  type SessionNavigator,
  type SessionState,
} from '@/facades/session';
import { createTestQueryClient } from './query-client';

export function createFakeNavigator() {
  let href = '/';
  let privateRoute = false;
  const navigator = {
    currentHref: vi.fn(() => href),
    isPrivateRoute: vi.fn(() => privateRoute),
    setSession: vi.fn<(state: SessionState) => void>(),
    revalidate: vi.fn(() => Promise.resolve()),
    navigate: vi.fn((next: string) => {
      href = next;
      return Promise.resolve();
    }),
    openAuthDialog: vi.fn((_tab: 'entrar' | 'cadastro') => Promise.resolve()),
  } satisfies SessionNavigator;
  return {
    navigator,
    /** Simula estar em uma tela (privada ou não). */
    at(next: string, isPrivate = false) {
      href = next;
      privateRoute = isPrivate;
    },
  };
}

export function createTestSession(options: { queryClient?: QueryClient } = {}) {
  const queryClient = options.queryClient ?? createTestQueryClient();
  const store = createSessionStore();
  const fake = createFakeNavigator();
  const controller = createSessionController({ store, queryClient, navigator: fake.navigator });
  const runtime = { store, controller };

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <SessionRuntimeContext.Provider value={runtime}>{children}</SessionRuntimeContext.Provider>
      </QueryClientProvider>
    );
  }

  return { queryClient, store, controller, runtime, Wrapper, ...fake };
}
