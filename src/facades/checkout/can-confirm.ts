export type CheckoutStep = 'editing' | 'reviewing' | 'submitting';

export interface ConfirmConditions {
  step: CheckoutStep;
  hasWallet: boolean;
  connected: boolean;
  /** A cotação da revisão chegou. */
  hasQuote: boolean;
  /** Esgotado ou estoque insuficiente. */
  blocking: boolean;
  expired: boolean;
  /** Evento mudou um item depois da cotação da revisão. */
  stale: boolean;
  changes: number;
  acknowledged: boolean;
}

export interface ConfirmState {
  canConfirm: boolean;
  /** Motivo em texto (ligado ao botão por `aria-describedby`). */
  blockReason: string | null;
}

export const BLOCK_REASONS = {
  submitting: 'Enviando seu pedido…',
  notReviewing: 'Revise o pedido antes de confirmar.',
  noWallet: 'Selecione uma carteira para continuar.',
  disconnected: 'Conecte a carteira para confirmar a compra.',
  noQuote: 'Calculando os valores do pedido…',
  blocking: 'Alguns itens não estão mais disponíveis. Volte ao carrinho para ajustar.',
  expired: 'A cotação expirou. Atualize os valores.',
  stale: 'Os valores mudaram. Atualize a revisão.',
  changes: 'Aceite os novos valores para confirmar.',
} as const;

/**
 * Só confirma com revisão aberta, carteira conectada e cotação válida, atual e
 * aceita. A ordem dos motivos é a ordem em que o usuário resolve.
 */
export function confirmState(conditions: ConfirmConditions): ConfirmState {
  const reason = (() => {
    if (conditions.step === 'submitting') return BLOCK_REASONS.submitting;
    if (conditions.step !== 'reviewing') return BLOCK_REASONS.notReviewing;
    if (!conditions.hasWallet) return BLOCK_REASONS.noWallet;
    if (!conditions.connected) return BLOCK_REASONS.disconnected;
    if (!conditions.hasQuote) return BLOCK_REASONS.noQuote;
    if (conditions.blocking) return BLOCK_REASONS.blocking;
    if (conditions.expired) return BLOCK_REASONS.expired;
    if (conditions.stale) return BLOCK_REASONS.stale;
    if (conditions.changes > 0 && !conditions.acknowledged) return BLOCK_REASONS.changes;
    return null;
  })();
  return { canConfirm: reason === null, blockReason: reason };
}
