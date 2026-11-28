import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { RouterProvider, type RouterHistory } from '@tanstack/react-router';
import { useState } from 'react';
import { LiveRegion } from '@/components/ui/live-region';
import { Toaster } from '@/components/ui/sonner';
import { QueryDevtools } from './devtools';
import { createQueryClient } from './query-client';
import { createAppRouter } from './router';

interface AppProvidersProps {
  /** Injetáveis para testes; em produção são criados uma única vez. */
  queryClient?: QueryClient;
  history?: RouterHistory;
}

export function AppProviders({ queryClient: injectedClient, history }: AppProvidersProps) {
  const [queryClient] = useState(() => injectedClient ?? createQueryClient());
  const [router] = useState(() => createAppRouter(queryClient, { history }));

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
      <LiveRegion />
      <QueryDevtools />
    </QueryClientProvider>
  );
}
