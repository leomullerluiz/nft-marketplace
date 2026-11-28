/**
 * Liga a sessão (`facades/session`) ao router: o `SessionNavigator` traduz as
 * reações do controller (redirecionar, reavaliar guards, abrir o diálogo de
 * login) em chamadas ao TanStack Router.
 */
import type { QueryClient } from '@tanstack/react-query';
import type { AuthResponse } from '@/contracts';
import {
  createSessionController,
  createSessionStore,
  type SessionNavigator,
  type SessionRuntime,
  type SessionState,
} from '@/facades/session';
import { withAuthDialog, withoutAuthParams } from '@/lib/auth-href';
import type { AppRouter } from './router';
import { ANONYMOUS_SESSION, type RouterSession } from './router-context';

export function toRouterSession(state: SessionState): RouterSession {
  if (state.status === 'authenticated') return { status: 'authenticated', user: state.user };
  if (state.status === 'expired') return { status: 'expired', user: null };
  return ANONYMOUS_SESSION;
}

export function createRouterNavigator(router: AppRouter): SessionNavigator {
  const currentHref = () => withoutAuthParams(router.state.location.href);
  return {
    currentHref,
    isPrivateRoute: () => router.state.matches.some((match) => match.routeId === '/_auth'),
    setSession(state) {
      router.update({
        ...router.options,
        context: { ...router.options.context, session: toRouterSession(state) },
      });
    },
    revalidate: () => router.invalidate(),
    navigate: (href) => router.navigate({ href, replace: true }),
    openAuthDialog: (tab) => router.navigate({ href: withAuthDialog(currentHref(), tab) }),
  };
}

export interface SessionRuntimeOptions {
  queryClient: QueryClient;
  router: AppRouter;
  /** Testes: começa autenticado com uma sessão real (token válido no mock). */
  initialAuth?: AuthResponse;
  /** Storybook: começa no estado dado, sem bootstrap nem token. */
  initialSession?: RouterSession;
}

export function createSessionRuntime({
  queryClient,
  router,
  initialAuth,
  initialSession,
}: SessionRuntimeOptions): SessionRuntime {
  const store = initialSession
    ? createSessionStore(
        initialSession.status === 'authenticated'
          ? {
              status: 'authenticated',
              user: initialSession.user,
              expiresAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
            }
          : { status: 'anonymous' },
      )
    : createSessionStore();
  if (initialAuth) store.authenticate(initialAuth);
  const controller = createSessionController({
    store,
    queryClient,
    navigator: createRouterNavigator(router),
  });
  return { store, controller };
}
