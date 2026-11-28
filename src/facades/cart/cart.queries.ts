import { queryOptions } from '@tanstack/react-query';
import { api } from '@/services/api';
import { sessionBridge } from '@/services/http';
import { cartScope, rootKeys, type CartScope } from '../shared/keys';

export const cartKeys = {
  detail: (scope: CartScope) => rootKeys.cartOf(scope),
};

export const cartQueries = {
  /** Carrinho atual; sempre revalidado ao montar (preço e estoque mudam). */
  detail: (scope: CartScope) =>
    queryOptions({
      queryKey: cartKeys.detail(scope),
      queryFn: ({ signal }) => api.cart.get(signal),
      staleTime: 0,
    }),
};

/** Escopo do carrinho: usuário autenticado ou visitante (`X-Cart-Token`). */
export function currentCartScope(userId: string | null): CartScope {
  return cartScope(userId, sessionBridge.getCartToken());
}
