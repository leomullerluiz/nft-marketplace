import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { RouterProvider, type RouterHistory } from '@tanstack/react-router';
import { useState } from 'react';
import { LiveRegion } from '@/components/ui/live-region';
import { Toaster } from '@/components/ui/sonner';
import { QueryDevtools } from './devtools';
import { env } from '@/lib/env';
import { createQueryClient } from './query-client';
import { RealtimeProvider } from './realtime-provider';
import { createAppRouter } from './router';
import { SessionProvider } from './session-provider';
import { createSessionRuntime } from './session-runtime';

interface AppProvidersProps {
  /** Injetáveis para testes; em produção são criados uma única vez. */
  queryClient?: QueryClient;
  history?: RouterHistory;
}

export function AppProviders({ queryClient: injectedClient, history }: AppProvidersProps) {
  const [app] = useState(() => {
    const queryClient = injectedClient ?? createQueryClient();
    const router = createAppRouter(queryClient, { history });
    return { queryClient, router, session: createSessionRuntime({ queryClient, router }) };
  });

  return (
    <QueryClientProvider client={app.queryClient}>
      <SessionProvider runtime={app.session}>
        {env.VITE_ENABLE_REALTIME ? (
          <RealtimeProvider>
            <RouterProvider router={app.router} />
          </RealtimeProvider>
        ) : (
          <RouterProvider router={app.router} />
        )}
      </SessionProvider>
      <Toaster />
      <LiveRegion />
      <QueryDevtools />
    </QueryClientProvider>
  );
}
