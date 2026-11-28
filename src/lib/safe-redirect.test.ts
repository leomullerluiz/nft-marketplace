import { describe, expect, it } from 'vitest';
import { isSafeRedirect, safeRedirect } from './safe-redirect';

describe('isSafeRedirect', () => {
  it.each(['/', '/carrinho', '/checkout/pagamento?x=1', '/perfil?aba=colecao#topo'])(
    'aceita %s',
    (value) => {
      expect(isSafeRedirect(value)).toBe(true);
    },
  );

  it.each([
    ['vazio', ''],
    ['URL absoluta', 'https://evil.example'],
    ['protocolo relativo', '//evil.example'],
    ['barra invertida', '/\\evil.example'],
    ['javascript:', 'javascript:alert(1)'],
    ['relativo sem barra', 'carrinho'],
    ['caractere de controle', '/carr\tinho'],
    ['DEL', '/carrinho\u007f'],
    ['muito longo', `/${'a'.repeat(2048)}`],
    ['não string', 42],
    ['undefined', undefined],
  ])('recusa %s', (_label, value) => {
    expect(isSafeRedirect(value)).toBe(false);
  });
});

describe('safeRedirect', () => {
  it('devolve o destino seguro ou o fallback', () => {
    expect(safeRedirect('/carrinho')).toBe('/carrinho');
    expect(safeRedirect('//evil.example')).toBe('/');
    expect(safeRedirect(undefined, '/perfil')).toBe('/perfil');
  });
});
