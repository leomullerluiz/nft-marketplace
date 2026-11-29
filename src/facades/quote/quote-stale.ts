import type { QueryClient } from '@tanstack/react-query';
import type { CartScope } from '../shared/keys';
import { rootKeys } from '../shared/keys';

/** Momento em que um evento tornou a cotação desatualizada (por escopo do carrinho). */
export const quoteStaleKey = (scope: CartScope) =>
  [...rootKeys.cartOf(scope), 'quote-stale'] as const;

/** `nft.updated` de item no carrinho: valores em tela não valem até a próxima cotação. */
export function markQuoteStale(queryClient: QueryClient, scope: CartScope, at = Date.now()): void {
  queryClient.setQueryData(quoteStaleKey(scope), at);
}
