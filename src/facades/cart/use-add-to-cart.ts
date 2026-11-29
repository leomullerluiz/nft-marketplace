import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AddCartItemInput, Cart } from '@/contracts';
import { api } from '@/services/api';
import { cartKeys, cartQueries } from './cart.queries';
import { useCartScope } from './use-cart-scope';

/** Carrinho atual (para saber quanto de cada edição já está nele). */
export function useCartDetail(): Cart | undefined {
  const scope = useCartScope();
  return useQuery({ ...cartQueries.detail(scope), meta: { silent: true } }).data;
}

/** Quantidade de uma edição já no carrinho. */
export function quantityInCart(cart: Cart | undefined, nftId: string, editionId: string): number {
  return (
    cart?.items
      .filter((item) => item.nftId === nftId && item.editionId === editionId)
      .reduce((total, item) => total + item.quantity, 0) ?? 0
  );
}

/**
 * `POST /cart/items`: grava o carrinho devolvido no cache (contador do header
 * atualiza na hora). A SPEC-13 reaproveita no `useCartFacade`.
 */
export function useAddToCart() {
  const queryClient = useQueryClient();
  const scope = useCartScope();
  return useMutation({
    mutationFn: (input: AddCartItemInput) => api.cart.addItem(input),
    onSuccess: (cart) => queryClient.setQueryData(cartKeys.detail(scope), cart),
  });
}
