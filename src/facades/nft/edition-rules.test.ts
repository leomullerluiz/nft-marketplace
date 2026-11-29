import { describe, expect, it } from 'vitest';
import type { Edition } from '@/contracts';
import { clampQuantity, maxQuantity, pickEdition, unavailableReason } from './edition-rules';

const edition = (id: Edition['id'], available: number, maxPerOrder = 3): Edition => ({
  id,
  label: id,
  supply: 50,
  available,
  maxPerOrder,
});

const EDITIONS = [edition('1-1', 0, 1), edition('1-10', 4, 2), edition('1-50', 12, 3)];

describe('pickEdition', () => {
  it('usa a edição da URL quando válida', () => {
    expect(pickEdition(EDITIONS, '1-50')?.id).toBe('1-50');
  });

  it('mantém a da URL mesmo esgotada (a tela avisa)', () => {
    expect(pickEdition(EDITIONS, '1-1')?.id).toBe('1-1');
  });

  it('sem URL (ou inexistente): a primeira disponível', () => {
    expect(pickEdition(EDITIONS, undefined)?.id).toBe('1-10');
    expect(pickEdition(EDITIONS, 'open')?.id).toBe('1-10');
  });

  it('todas esgotadas: nenhuma', () => {
    expect(pickEdition([edition('1-1', 0), edition('1-10', 0)], undefined)).toBeUndefined();
  });
});

describe('maxQuantity', () => {
  it('min(estoque, máximo por pedido) − já no carrinho', () => {
    expect(maxQuantity(edition('1-50', 12, 3), 0)).toBe(3);
    expect(maxQuantity(edition('1-50', 2, 3), 0)).toBe(2);
    expect(maxQuantity(edition('1-50', 12, 3), 2)).toBe(1);
    expect(maxQuantity(edition('1-50', 12, 3), 5)).toBe(0);
    expect(maxQuantity(undefined, 0)).toBe(0);
  });
});

describe('unavailableReason', () => {
  it('esgotada, limite do carrinho ou disponível', () => {
    expect(unavailableReason(edition('1-1', 0), 0)).toBe('sold-out');
    expect(unavailableReason(undefined, 0)).toBe('sold-out');
    expect(unavailableReason(edition('1-50', 12, 3), 3)).toBe('cart-limit');
    expect(unavailableReason(edition('1-50', 12, 3), 2)).toBeNull();
  });
});

describe('clampQuantity', () => {
  it('inteiro dentro de [1, max]', () => {
    expect(clampQuantity(5, 3)).toBe(3);
    expect(clampQuantity(0, 3)).toBe(1);
    expect(clampQuantity(2.7, 3)).toBe(2);
    expect(clampQuantity(Number.NaN, 3)).toBe(1);
    expect(clampQuantity(2, 0)).toBe(1);
  });
});
