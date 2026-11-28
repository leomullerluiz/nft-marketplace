import { QueryClient } from '@tanstack/react-query';

/** Sem retry nem coleta de lixo: cada teste vê só o que provocou. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });
}
