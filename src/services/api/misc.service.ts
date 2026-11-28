import { HealthResponseSchema, type HealthResponse, type NewsletterInput } from '@/contracts';
import { http, parseResponse } from '../http';

export const newsletterService = {
  /** Responde 202 (inscrição aceita). */
  subscribe: (input: NewsletterInput): Promise<void> =>
    http.post('/newsletter', input).then(() => undefined),
};

export const healthService = {
  check: (signal?: AbortSignal): Promise<HealthResponse> =>
    http
      .get('/health', { signal })
      .then((r) => parseResponse(HealthResponseSchema, r.data, 'GET /health')),
};
