/**
 * Raízes das query keys. Cada facade monta suas keys a partir daqui; a SPEC-09
 * usa as raízes para limpar dados privados no logout/troca de usuário.
 *
 * - `['public', …]`: catálogo e detalhe (iguais para todos).
 * - `['private', userId, …]`: dados do usuário (isolados por id).
 * - `['cart', scope, …]`: carrinho e cotação (`user:<id>` ou `guest:<token>`).
 */
export type CartScope = `user:${string}` | `guest:${string}`;

export const rootKeys = {
  session: ['session'] as const,
  public: ['public'] as const,
  private: ['private'] as const,
  privateOf: (userId: string) => ['private', userId] as const,
  cart: ['cart'] as const,
  cartOf: (scope: CartScope) => ['cart', scope] as const,
};

export function cartScope(userId: string | null, guestToken: string): CartScope {
  return userId ? `user:${userId}` : `guest:${guestToken}`;
}
