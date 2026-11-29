import type { QueryClient } from '@tanstack/react-query';
import { cartQueries, currentCartScope } from '../cart/cart.queries';

/**
 * Para o `beforeLoad` de `/checkout/pagamento`: `false` quando o carrinho está
 * vazio. Falha ao buscar não bloqueia (a página mostra o erro e o "tentar de novo").
 */
export async function hasCheckoutItems(queryClient: QueryClient, userId: string): Promise<boolean> {
  try {
    const cart = await queryClient.ensureQueryData(cartQueries.detail(currentCartScope(userId)));
    return cart.items.length > 0;
  } catch {
    return true;
  }
}
