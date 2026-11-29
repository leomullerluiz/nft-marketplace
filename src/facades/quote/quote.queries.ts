import type { Network } from '@/contracts';
import type { CartScope } from '../shared/keys';
import { rootKeys } from '../shared/keys';

export const quoteKeys = {
  /** Uma cotação por versão do carrinho e rede: resposta antiga nunca sobrescreve a nova. */
  detail: (scope: CartScope, cartVersion: number, network: Network) =>
    [...rootKeys.cartOf(scope), 'quote', cartVersion, network] as const,
};
