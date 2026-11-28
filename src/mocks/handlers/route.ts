/**
 * Infraestrutura comum dos handlers REST: cenários (latência, falhas,
 * timeout), sessão, carrinho do visitante, validação do corpo com o contrato,
 * envelope de erro e registro de requisições.
 */
import { delay, http, HttpResponse } from 'msw';
import { ZodError, type z } from 'zod';
import { CART_TOKEN_HEADER, REQUEST_ID_HEADER } from '@/contracts';
import { env } from '@/lib/env';
import { createUuid } from '@/lib/ids';
import { lookupSession } from '../db/repositories/sessions';
import type { OwnerKey, UserRecord } from '../db/types';
import { logRequest, planRequest } from '../scenarios/runtime';
import type { HttpMethod } from '../scenarios/types';
import { errorResponse, MockHttpError, validationError } from '../utils/http-error';

export interface RouteContext {
  request: Request;
  url: URL;
  params: Record<string, string>;
  requestId: string;
  /** Efeito `empty` do cenário (listagens vazias). */
  empty: boolean;
  token: string | null;
  /** Usuário da sessão; `null` sem token. Token expirado → 401 SESSION_EXPIRED. */
  user(): UserRecord | null;
  /** Exige sessão válida (401 UNAUTHENTICATED/SESSION_EXPIRED). */
  requireUser(): UserRecord;
  /** Dono do carrinho: usuário autenticado ou visitante (`X-Cart-Token`). */
  cartOwner(): OwnerKey;
  /** Corpo JSON validado pelo schema do contrato (422 com `fieldErrors`). */
  body<T extends z.ZodType>(schema: T): Promise<z.output<T>>;
}

type Resolver = (context: RouteContext) => Response | Promise<Response>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function createContext(
  request: Request,
  params: Record<string, string>,
  requestId: string,
  empty: boolean,
): RouteContext {
  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null;
  let resolved: UserRecord | null | undefined;

  const context: RouteContext = {
    request,
    url: new URL(request.url),
    params,
    requestId,
    empty,
    token,
    user() {
      if (resolved !== undefined) return resolved;
      const lookup = lookupSession(token);
      if (lookup.status === 'expired') throw new MockHttpError('SESSION_EXPIRED');
      if (lookup.status === 'none' && token) throw new MockHttpError('SESSION_EXPIRED');
      resolved = lookup.status === 'valid' ? lookup.user : null;
      return resolved;
    },
    requireUser() {
      const user = context.user();
      if (!user) throw new MockHttpError('UNAUTHENTICATED');
      return user;
    },
    cartOwner() {
      const user = context.user();
      if (user) return `user:${user.id}`;
      const cartToken = request.headers.get(CART_TOKEN_HEADER);
      if (!cartToken || !UUID.test(cartToken)) {
        throw new MockHttpError('BAD_REQUEST', { message: `Envie o header ${CART_TOKEN_HEADER}.` });
      }
      return `guest:${cartToken}`;
    },
    async body(schema) {
      let raw: unknown;
      try {
        raw = await request.clone().json();
      } catch {
        throw new MockHttpError('BAD_REQUEST', { message: 'Corpo JSON inválido.' });
      }
      const result = schema.safeParse(raw);
      if (!result.success) throw validationError(result.error);
      return result.data;
    },
  };
  return context;
}

function toErrorResponse(error: unknown, requestId: string): Response {
  if (error instanceof MockHttpError) return errorResponse(error.code, error.extra, requestId);
  if (error instanceof ZodError) {
    const mapped = validationError(error);
    return errorResponse(mapped.code, mapped.extra, requestId);
  }
  console.error('[mocks] erro inesperado no handler', error);
  return errorResponse('INTERNAL_ERROR', {}, requestId);
}

export function apiPath(route: string): string {
  return `${env.VITE_API_BASE_URL}${route}`;
}

/** Registra uma rota da API simulada sujeita aos cenários. */
export function route(method: HttpMethod, path: string, resolver: Resolver) {
  return http[method](apiPath(path), async ({ request, params }) => {
    const requestId = request.headers.get(REQUEST_ID_HEADER) ?? createUuid();
    const pathname = new URL(request.url).pathname;
    const plan = planRequest(method, path);
    const effect = plan.effect;

    if (plan.latencyMs > 0) await delay(plan.latencyMs);

    if (effect?.type === 'network-error') {
      logRequest({ method: method.toUpperCase(), path: pathname, status: 0, at: Date.now() });
      return HttpResponse.error();
    }

    let response: Response;
    if (effect?.type === 'error') {
      response = errorResponse(effect.code, {}, requestId);
    } else {
      try {
        const context = createContext(
          request,
          params as Record<string, string>,
          requestId,
          effect?.type === 'empty',
        );
        response = await resolver(context);
      } catch (error) {
        response = toErrorResponse(error, requestId);
      }
      // Operação já gravada, mas a resposta nunca chega: o cliente estoura o timeout
      // e a retentativa com a mesma chave de idempotência recupera o resultado.
      if (effect?.type === 'timeout-after-commit') {
        logRequest({ method: method.toUpperCase(), path: pathname, status: 0, at: Date.now() });
        await delay('infinite');
      }
    }

    response.headers.set(REQUEST_ID_HEADER, requestId);
    logRequest({
      method: method.toUpperCase(),
      path: pathname,
      status: response.status,
      at: Date.now(),
    });
    return response;
  });
}

export const ok = <T>(data: T, init?: ResponseInit) => HttpResponse.json(data as never, init);
export const noContent = (status = 204) => new HttpResponse(null, { status });
