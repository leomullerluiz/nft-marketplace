import { describe, expect, it } from 'vitest';
import { getDomain } from './tldts-lite';

describe('tldts-lite', () => {
  it('domínio registrável pelos dois últimos rótulos', () => {
    expect(getDomain('api.kurio.example')).toBe('kurio.example');
    expect(getDomain('Kurio.Example.')).toBe('kurio.example');
  });

  it('host de um rótulo (localhost) não tem domínio registrável', () => {
    expect(getDomain('localhost')).toBeNull();
    expect(getDomain('')).toBeNull();
  });
});
