import { useRouteContext } from '@tanstack/react-router';
import type { CartScope } from '../shared/keys';
import { currentCartScope } from './cart.queries';

/** Id do usuário logado (contexto do router) ou `null` para visitante. */
export function useSessionUserId(): string | null {
  return useRouteContext({
    from: '__root__',
    // Routers de teste podem não ter sessão no contexto.
    select: (context) => context.session?.user?.id ?? null,
  });
}

/** Escopo do carrinho atual: `user:<id>` ou `guest:<token>`. */
export function useCartScope(): CartScope {
  return currentCartScope(useSessionUserId());
}
