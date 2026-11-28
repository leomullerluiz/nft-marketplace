import { http, HttpResponse } from 'msw';
import type { HealthResponse } from '@/contracts';
import { env } from '@/lib/env';
import { getActiveScenario } from '../scenario-selection';

/**
 * `GET /api/health`: diagnóstico da camada de mocks (útil no painel, no
 * Storybook e para conferir que o MSW está interceptando).
 */
export const healthHandlers = [
  http.get(`${env.VITE_API_BASE_URL}/health`, () =>
    HttpResponse.json<HealthResponse>({ status: 'ok', mocks: true, scenario: getActiveScenario() }),
  ),
];
