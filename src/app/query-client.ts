import { QueryClient } from '@tanstack/react-query';

/**
 * Configuração base do cache. A política completa por domínio (retry só para
 * erros transitórios, staleTime por recurso) entra na SPEC-05.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: true,
        retry: 1,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
