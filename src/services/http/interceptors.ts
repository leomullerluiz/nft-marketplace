import type { AxiosInstance } from 'axios';
import { CART_TOKEN_HEADER, REQUEST_ID_HEADER } from '@/contracts';
import { createUuid } from '@/lib/ids';
import { afterStartup } from '@/lib/startup-gate';
import { normalizeError } from './errors';
import { sessionBridge } from './session-bridge';

/** Token enviado em `Authorization: Bearer …` pela requisição que falhou. */
function bearerTokenOf(error: unknown): string | null {
  const headers = (error as { config?: { headers?: { get?: (name: string) => unknown } } }).config
    ?.headers;
  const value = headers?.get?.('Authorization');
  return typeof value === 'string' && value.startsWith('Bearer ') ? value.slice(7) : null;
}

/**
 * Request: autenticação, carrinho de visitante e id de rastreio.
 * Response: todo erro vira `AppError`; sessão expirada é notificada uma vez.
 * Sem retry aqui: repetir é decisão do React Query (queries) ou da facade
 * (pedido idempotente), para nunca duplicar uma operação.
 */
export function installInterceptors(instance: AxiosInstance): void {
  // Com mocks, a primeira requisição espera o Service Worker (o app já renderizou).
  instance.interceptors.request.use(async (config) => {
    await afterStartup();
    return config;
  });
  instance.interceptors.request.use((config) => {
    const token = sessionBridge.getToken();
    if (token && !config.headers.has('Authorization')) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
    config.headers.set(CART_TOKEN_HEADER, sessionBridge.getCartToken());
    if (!config.headers.has(REQUEST_ID_HEADER)) {
      config.headers.set(REQUEST_ID_HEADER, createUuid());
    }
    return config;
  });

  instance.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      const appError = normalizeError(error);
      const sentToken = bearerTokenOf(error);
      // Sessão inválida: expirada, ou "não autenticado" apesar de termos enviado token.
      // Avisa com o token que a requisição usou: 401 de um token antigo não
      // derruba a sessão atual.
      if (
        appError.code === 'SESSION_EXPIRED' ||
        (appError.code === 'UNAUTHENTICATED' && sentToken)
      ) {
        sessionBridge.notifyExpired(sentToken ?? sessionBridge.getToken());
      }
      return Promise.reject(appError);
    },
  );
}
