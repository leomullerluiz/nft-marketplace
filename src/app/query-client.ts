import { QueryCache, QueryClient, type Query } from '@tanstack/react-query';
import { notify } from '@/lib/notify';
import type { AppError } from '@/services/http';
import { normalizeError } from '@/services/http';

declare module '@tanstack/react-query' {
  interface Register {
    /** Services e interceptors só lançam `AppError`. */
    defaultError: AppError;
    queryMeta: {
      /** Não avisar o usuário se o refetch em segundo plano falhar. */
      silent?: boolean;
    };
  }
}

/** Retentativas de queries; mutations nunca retentam (evita operação duplicada). */
export const QUERY_RETRY_LIMIT = 2;

/** Só erros transitórios (rede, timeout, 5xx, 429), no máximo 2 vezes. 4xx nunca. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  return normalizeError(error).retryable && failureCount < QUERY_RETRY_LIMIT;
}

/** Backoff exponencial: 1s, 2s, 4s… até 8s. */
export function queryRetryDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 8000);
}

/**
 * Falha de query: se a tela já tinha dados (refetch em segundo plano), avisa
 * com um toast e mantém a última versão. Na primeira carga, a própria tela
 * mostra o estado de erro, então não há toast.
 */
export function reportBackgroundError(
  error: unknown,
  query: Query<unknown, unknown, unknown>,
): void {
  const appError = normalizeError(error);
  if (appError.isAbort() || appError.isAuth()) return;
  if (query.meta?.silent) return;
  if (query.state.data === undefined) return;
  notify.error('Não foi possível atualizar os dados.', {
    description: 'Mostrando a última versão carregada.',
    id: 'background-refresh-error',
  });
}

export interface QueryClientOverrides {
  retryDelay?: (attempt: number) => number;
}

export function createQueryClient(overrides: QueryClientOverrides = {}): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({ onError: reportBackgroundError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: true,
        retry: shouldRetryQuery,
        retryDelay: overrides.retryDelay ?? queryRetryDelay,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
