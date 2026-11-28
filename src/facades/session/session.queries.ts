import { queryOptions } from '@tanstack/react-query';
import { api } from '@/services/api';
import { normalizeError } from '@/services/http';
import { rootKeys } from '../shared/keys';

export const sessionKeys = {
  current: (userId: string) => [...rootKeys.session, userId] as const,
};

export const sessionQueries = {
  /**
   * `GET /auth/session` com o token salvo (bootstrap e sessão vinda de outra
   * aba). 401 nunca é retentado; rede/5xx, uma vez.
   */
  current: (userId: string, token: string) =>
    queryOptions({
      queryKey: sessionKeys.current(userId),
      queryFn: ({ signal }) => api.auth.session(signal, token),
      staleTime: Infinity,
      retry: (failureCount, error) => normalizeError(error).retryable && failureCount < 1,
      meta: { silent: true },
    }),
};
