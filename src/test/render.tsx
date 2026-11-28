import { render, renderHook, type RenderOptions } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { createTestProviders, type ProviderOptions } from './providers';

/** Renderiza com QueryClient de teste, router em memória e sessão opcional. */
export async function renderWithProviders(
  ui: ReactElement,
  options: ProviderOptions & Omit<RenderOptions, 'wrapper'> = {},
) {
  const { route, session, queryClient: client, ...renderOptions } = options;
  const providers = await createTestProviders({ route, session, queryClient: client });
  const utils = render(ui, { ...renderOptions, wrapper: providers.Wrapper });
  return {
    ...utils,
    user: userEvent.setup(),
    queryClient: providers.queryClient,
    router: providers.router,
  };
}

/** `renderHook` com os mesmos providers (facades usam Query e router). */
export async function renderHookWithProviders<TResult, TProps>(
  hook: (props: TProps) => TResult,
  options: ProviderOptions & { initialProps?: TProps } = {},
) {
  const { initialProps, ...providerOptions } = options;
  const providers = await createTestProviders(providerOptions);
  const utils = renderHook(hook, { wrapper: providers.Wrapper, initialProps });
  return { ...utils, queryClient: providers.queryClient, router: providers.router };
}
