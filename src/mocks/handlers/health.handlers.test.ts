import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { resetScenarioMemory, setActiveScenario } from '../scenario-selection';
import { handlers } from './index';

// O servidor MSW compartilhado (src/test/msw-server.ts) entra na SPEC-06.
const server = setupServer(...handlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetScenarioMemory();
});
afterAll(() => server.close());

describe('GET /api/health', () => {
  it('responde que os mocks estão ativos com o cenário padrão', async () => {
    const response = await fetch(new URL('/api/health', location.origin));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', mocks: true, scenario: ['default'] });
  });

  it('reflete o cenário selecionado', async () => {
    setActiveScenario(['slow', 'favorites-fail']);
    const response = await fetch(new URL('/api/health', location.origin));
    expect(await response.json()).toMatchObject({ scenario: ['slow', 'favorites-fail'] });
  });
});
