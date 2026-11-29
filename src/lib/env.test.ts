import { describe, expect, it } from 'vitest';
import { InvalidEnvError, parseEnv } from './env';

describe('parseEnv', () => {
  it('aplica os defaults documentados quando nada é informado', () => {
    expect(parseEnv({})).toEqual({
      VITE_API_BASE_URL: '/api',
      VITE_SOCKET_URL: 'wss://realtime.kurio.mock',
      VITE_HTTP_TIMEOUT_MS: 8000,
      VITE_ENABLE_MOCKS: true,
      VITE_MOCK_SCENARIO: 'default',
      VITE_MOCK_SEED: 42,
      VITE_MOCK_LATENCY: 'variable',
      VITE_ENABLE_MOCK_PANEL: false,
      VITE_ENABLE_REALTIME: true,
    });
  });

  it('converte strings do Vite para os tipos corretos', () => {
    const env = parseEnv({
      VITE_HTTP_TIMEOUT_MS: '3000',
      VITE_ENABLE_MOCKS: 'false',
      VITE_MOCK_SEED: '7',
      VITE_MOCK_LATENCY: 'fixed',
      VITE_ENABLE_MOCK_PANEL: 'true',
    });

    expect(env.VITE_HTTP_TIMEOUT_MS).toBe(3000);
    expect(env.VITE_ENABLE_MOCKS).toBe(false);
    expect(env.VITE_MOCK_SEED).toBe(7);
    expect(env.VITE_MOCK_LATENCY).toBe('fixed');
    expect(env.VITE_ENABLE_MOCK_PANEL).toBe(true);
  });

  it('ignora variáveis que não são do app', () => {
    const env = parseEnv({ MODE: 'test', DEV: true, BASE_URL: '/' });
    expect(env).not.toHaveProperty('MODE');
  });

  it.each([
    ['VITE_ENABLE_MOCKS', 'sim'],
    ['VITE_HTTP_TIMEOUT_MS', '-1'],
    ['VITE_HTTP_TIMEOUT_MS', 'abc'],
    ['VITE_MOCK_LATENCY', 'lenta'],
    ['VITE_SOCKET_URL', 'não é url'],
    ['VITE_API_BASE_URL', ''],
  ])('falha cedo quando %s = %j', (key, value) => {
    expect(() => parseEnv({ [key]: value })).toThrow(InvalidEnvError);
  });

  it('nomeia a variável inválida na mensagem de erro', () => {
    expect(() => parseEnv({ VITE_MOCK_LATENCY: 'lenta' })).toThrow(/VITE_MOCK_LATENCY/);
  });
});
