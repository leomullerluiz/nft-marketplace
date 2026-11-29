/**
 * App real (rotas, sessão, layout) em memória para testes de página.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import { createAppRouter } from '@/app/router';
import { SessionProvider } from '@/app/session-provider';
import { createSessionRuntime } from '@/app/session-runtime';
import type { AuthResponse } from '@/contracts';
import { createTestQueryClient } from './query-client';

export async function renderApp(path: string, options: { initialAuth?: AuthResponse } = {}) {
  const queryClient = createTestQueryClient();
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const runtime = createSessionRuntime({ queryClient, router, initialAuth: options.initialAuth });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider runtime={runtime}>
        <RouterProvider router={router} />
      </SessionProvider>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(router.state.status).toBe('idle'));
  return { ...utils, router, runtime, queryClient, user: userEvent.setup() };
}
