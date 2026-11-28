import type { QueryClient } from '@tanstack/react-query';

/**
 * Contexto disponível em `beforeLoad` e `loader` de todas as rotas.
 * A SPEC-09 adiciona `session`.
 */
export interface RouterContext {
  queryClient: QueryClient;
}
