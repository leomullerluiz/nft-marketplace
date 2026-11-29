import { BLOCKING_CART_ISSUES, type Cart, type CartItem } from '@/contracts';

/** Máximo de uma linha: min(estoque, máximo por pedido), nunca menos que 1. */
export function lineLimit(item: Pick<CartItem, 'available' | 'maxPerOrder'>): number {
  return Math.max(1, Math.min(item.available, item.maxPerOrder));
}

/** Estoque insuficiente ou edição esgotada impedem seguir para o pagamento. */
export function hasBlockingIssues(cart: Cart | undefined): boolean {
  return (
    cart?.items.some((item) => item.issues.some((issue) => BLOCKING_CART_ISSUES.has(issue.code))) ??
    false
  );
}

/** Carrinho com a quantidade de uma linha trocada (atualização otimista). */
export function withQuantity(cart: Cart, itemId: string, quantity: number): Cart {
  const items = cart.items.map((item) => (item.id === itemId ? { ...item, quantity } : item));
  return { ...cart, items, itemCount: items.reduce((total, item) => total + item.quantity, 0) };
}

/** Carrinho sem uma linha (remoção otimista). */
export function withoutItem(cart: Cart, itemId: string): Cart {
  const items = cart.items.filter((item) => item.id !== itemId);
  return { ...cart, items, itemCount: items.reduce((total, item) => total + item.quantity, 0) };
}
