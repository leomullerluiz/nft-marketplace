import { useQuery } from '@tanstack/react-query';
import { cartQueries, currentCartScope } from './cart.queries';

/**
 * Quantidade de itens do carrinho para o header e a barra inferior.
 * Falha ao carregar não quebra o layout: o contador só não aparece.
 */
export function useCartCount(userId: string | null): number {
  const { data } = useQuery({
    ...cartQueries.detail(currentCartScope(userId)),
    select: (cart) => cart.itemCount,
    meta: { silent: true },
  });
  return data ?? 0;
}
