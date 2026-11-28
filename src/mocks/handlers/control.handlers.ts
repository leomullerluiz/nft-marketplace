/**
 * `/api/__mocks/*`: a mesma API de controle via HTTP (painel e ferramentas
 * externas). Não passa pelos cenários nem entra no log de requisições.
 */
import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import { EditionIdSchema, EthStringSchema } from '@/contracts';
import { kurioMocks } from '../control/api';
import { errorResponse, fieldErrorsFrom } from '../utils/http-error';
import { apiPath } from './route';

const ScenarioBody = z.object({ scenario: z.union([z.string(), z.array(z.string())]).optional() });
const NftPatchBody = z.object({
  price: EthStringSchema.optional(),
  editions: z
    .array(z.object({ id: EditionIdSchema, available: z.number().int().min(0) }))
    .optional(),
});
const ResolveBody = z.object({
  outcome: z.enum(['confirmed', 'rejected']),
  reason: z.string().optional(),
});

async function parse<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.output<T> | Response> {
  const raw: unknown = await request.json().catch(() => ({}));
  const result = schema.safeParse(raw);
  return result.success
    ? result.data
    : errorResponse('VALIDATION_ERROR', { fieldErrors: fieldErrorsFrom(result.error) });
}

const control = (path: string) => apiPath(`/__mocks${path}`);

export const controlHandlers = [
  http.get(control('/state'), () => HttpResponse.json(kurioMocks.getState())),

  http.post(control('/reset'), async ({ request }) => {
    const body = await parse(request, ScenarioBody);
    if (body instanceof Response) return body;
    await kurioMocks.reset(body.scenario);
    return HttpResponse.json({ scenario: kurioMocks.getState().activeScenario });
  }),

  http.post(control('/scenario'), async ({ request }) => {
    const body = await parse(request, ScenarioBody);
    if (body instanceof Response) return body;
    return HttpResponse.json({ scenario: kurioMocks.setScenario(body.scenario ?? 'default') });
  }),

  http.post(control('/nfts/:id'), async ({ request, params }) => {
    const body = await parse(request, NftPatchBody);
    if (body instanceof Response) return body;
    try {
      kurioMocks.nft.update(String(params.id), body);
    } catch {
      return errorResponse('NFT_NOT_FOUND');
    }
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(control('/orders/:id/resolve'), async ({ request, params }) => {
    const body = await parse(request, ResolveBody);
    if (body instanceof Response) return body;
    kurioMocks.orders.resolve(String(params.id), body.outcome, body.reason);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(control('/sessions/expire'), () =>
    HttpResponse.json({ expired: kurioMocks.session.expire() }),
  ),

  http.post(control('/socket/:action'), ({ params }) => {
    switch (params.action) {
      case 'drop':
        return HttpResponse.json({ dropped: kurioMocks.socket.drop() });
      case 'offline':
        kurioMocks.socket.setOffline(true);
        return new HttpResponse(null, { status: 204 });
      case 'online':
        kurioMocks.socket.setOffline(false);
        return new HttpResponse(null, { status: 204 });
      case 'replay':
        return HttpResponse.json({ replayed: kurioMocks.socket.replayLast() });
      default:
        return errorResponse('ROUTE_NOT_FOUND');
    }
  }),
];
