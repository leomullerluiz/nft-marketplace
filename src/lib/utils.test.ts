import { describe, expect, it } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  it('concatena classes e ignora valores falsos', () => {
    expect(cn('px-2', false, undefined, null, 'py-1')).toBe('px-2 py-1');
  });

  it('aplica classes condicionais em objeto', () => {
    expect(cn('base', { ativo: true, inativo: false })).toBe('base ativo');
  });

  it('resolve conflitos do Tailwind mantendo a última classe', () => {
    expect(cn('px-2 text-sm', 'px-4')).toBe('text-sm px-4');
  });
});
