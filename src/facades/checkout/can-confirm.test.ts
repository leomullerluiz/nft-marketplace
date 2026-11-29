import { describe, expect, it } from 'vitest';
import { BLOCK_REASONS, confirmState, type ConfirmConditions } from './can-confirm';

const ready: ConfirmConditions = {
  step: 'reviewing',
  hasWallet: true,
  connected: true,
  hasQuote: true,
  blocking: false,
  expired: false,
  stale: false,
  changes: 0,
  acknowledged: false,
};

describe('confirmState', () => {
  it('revisão válida, sem mudanças: pode confirmar', () => {
    expect(confirmState(ready)).toEqual({ canConfirm: true, blockReason: null });
  });

  it('mudanças aceitas: pode confirmar', () => {
    expect(confirmState({ ...ready, changes: 2, acknowledged: true }).canConfirm).toBe(true);
  });

  it.each<[string, Partial<ConfirmConditions>, string]>([
    ['enviando', { step: 'submitting' }, BLOCK_REASONS.submitting],
    ['fora da revisão', { step: 'editing' }, BLOCK_REASONS.notReviewing],
    ['sem carteira', { hasWallet: false }, BLOCK_REASONS.noWallet],
    ['desconectada', { connected: false }, BLOCK_REASONS.disconnected],
    ['cotação chegando', { hasQuote: false }, BLOCK_REASONS.noQuote],
    ['esgotado', { blocking: true, acknowledged: true }, BLOCK_REASONS.blocking],
    ['expirada', { expired: true }, BLOCK_REASONS.expired],
    ['desatualizada', { stale: true, changes: 1, acknowledged: true }, BLOCK_REASONS.stale],
    ['mudanças não aceitas', { changes: 1 }, BLOCK_REASONS.changes],
  ])('%s → bloqueado com motivo', (_, patch, reason) => {
    expect(confirmState({ ...ready, ...patch })).toEqual({
      canConfirm: false,
      blockReason: reason,
    });
  });

  it('o primeiro motivo vence (ordem em que o usuário resolve)', () => {
    expect(
      confirmState({ ...ready, connected: false, expired: true, stale: true, changes: 3 })
        .blockReason,
    ).toBe(BLOCK_REASONS.disconnected);
  });
});
