import { afterEach, describe, expect, it } from 'vitest';
import { api } from '@/services/api';
import { resetScenarioMemory, setActiveScenario } from '../scenario-selection';

// Usa o servidor MSW compartilhado (src/test/msw-server.ts) e o cliente real.
afterEach(() => resetScenarioMemory());

describe('GET /api/health', () => {
  it('responde que os mocks estão ativos com o cenário padrão', async () => {
    await expect(api.health.check()).resolves.toEqual({
      status: 'ok',
      mocks: true,
      scenario: ['default'],
    });
  });

  it('reflete o cenário selecionado', async () => {
    setActiveScenario(['slow', 'favorites-fail']);
    await expect(api.health.check()).resolves.toMatchObject({
      scenario: ['slow', 'favorites-fail'],
    });
  });
});
