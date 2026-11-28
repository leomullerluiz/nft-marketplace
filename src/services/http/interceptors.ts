import type { AxiosInstance } from 'axios';
import { CART_TOKEN_HEADER, REQUEST_ID_HEADER } from '@/contracts';
import { createUuid } from '@/lib/ids';
import { normalizeError } from './errors';
import { sessionBridge } from './session-bridge';

/**
 * Request: autenticação, carrinho de visitante e id de rastreio.
 * Response: todo erro vira `AppError`; sessão expirada é notificada uma vez.
 * Sem retry aqui: repetir é decisão do React Query (queries) ou da facade
 * (pedido idempotente), para nunca duplicar uma operação.
 */
export function installInterceptors(instance: AxiosInstance): void {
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
      const sentAuth = (
        error as { config?: { headers?: { has?: (h: string) => boolean } } }
      ).config?.headers?.has?.('Authorization');
      // Sessão inválida: expirada, ou "não autenticado" apesar de termos enviado token.
      if (
        appError.code === 'SESSION_EXPIRED' ||
        (appError.code === 'UNAUTHENTICATED' && sentAuth)
      ) {
        sessionBridge.notifyExpired(sessionBridge.getToken());
      }
      return Promise.reject(appError);
    },
  );
}
