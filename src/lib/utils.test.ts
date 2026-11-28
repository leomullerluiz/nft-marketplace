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

  it.each(['display', 'display-sm', 'heading', 'title', 'body-lg', 'body', 'caption', 'tiny'])(
    'trata text-%s como tamanho de fonte, não como cor',
    (size) => {
      expect(cn(`text-${size}`, 'text-primary')).toBe(`text-${size} text-primary`);
      expect(cn('text-muted-foreground', `text-${size}`)).toBe(
        `text-muted-foreground text-${size}`,
      );
    },
  );

  it('resolve conflito entre dois tamanhos da escala', () => {
    expect(cn('text-body', 'text-caption')).toBe('text-caption');
    expect(cn('text-sm', 'text-title')).toBe('text-title');
  });

  it('resolve conflito entre cores de token', () => {
    expect(cn('text-destructive', 'text-destructive-text')).toBe('text-destructive-text');
    expect(cn('border-input', 'border-input-strong')).toBe('border-input-strong');
  });
});
