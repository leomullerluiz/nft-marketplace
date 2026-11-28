import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Decorator, Loader } from '@storybook/react-vite';

/**
 * Um QueryClient novo por story (cache isolado entre stories). Criado num
 * loader para que o decorator de router receba o mesmo cliente no contexto.
 */
export const queryClientLoader: Loader = async () => ({
  queryClient: new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  }),
});

export function getStoryQueryClient(loaded: Record<string, unknown>): QueryClient {
  const client = loaded.queryClient;
  if (!(client instanceof QueryClient)) {
    throw new Error('queryClientLoader não rodou antes do decorator.');
  }
  return client;
}

export const withQueryClient: Decorator = (Story, ctx) => (
  <QueryClientProvider client={getStoryQueryClient(ctx.loaded)}>
    <Story />
  </QueryClientProvider>
);
