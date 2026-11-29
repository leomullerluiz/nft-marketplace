/**
 * Regras de edição e quantidade do detalhe (funções puras). A API valida de
 * novo ao adicionar ao carrinho; aqui a UI só evita pedir o impossível.
 */
import type { Edition, EditionId } from '@/contracts';

export type UnavailableReason = 'sold-out' | 'cart-limit' | null;

/**
 * Edição selecionada: a da URL se existir (mesmo esgotada: a tela avisa);
 * senão a primeira disponível; se todas esgotadas, nenhuma.
 */
export function pickEdition(
  editions: readonly Edition[],
  requested: EditionId | undefined,
): Edition | undefined {
  const fromUrl = requested ? editions.find((edition) => edition.id === requested) : undefined;
  return fromUrl ?? editions.find((edition) => edition.available > 0);
}

/** Quanto ainda dá para adicionar: min(estoque, máximo por pedido) − já no carrinho. */
export function maxQuantity(edition: Edition | undefined, inCart: number): number {
  if (!edition) return 0;
  return Math.max(0, Math.min(edition.available, edition.maxPerOrder) - inCart);
}

export function unavailableReason(edition: Edition | undefined, inCart: number): UnavailableReason {
  if (!edition || edition.available === 0) return 'sold-out';
  return maxQuantity(edition, inCart) < 1 ? 'cart-limit' : null;
}

/** Quantidade dentro de [1, max] (inteiro). */
export function clampQuantity(value: number, max: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(Math.max(Math.trunc(value), 1), Math.max(max, 1));
}
