import { lazy, Suspense } from 'react';

/**
 * Devtools do React Query e do TanStack Router: só em `vite dev`, nunca em
 * build, testes ou Storybook. Em build, `import.meta.env.DEV` é `false` e
 * os imports dinâmicos abaixo são eliminados do bundle.
 */
const enabled =
  import.meta.env.DEV &&
  import.meta.env.MODE !== 'test' &&
  import.meta.env.VITE_DISABLE_DEVTOOLS !== 'true';

const ReactQueryDevtools = enabled
  ? lazy(() =>
      import('@tanstack/react-query-devtools').then((m) => ({ default: m.ReactQueryDevtools })),
    )
  : null;

const TanStackRouterDevtools = enabled
  ? lazy(() =>
      import('@tanstack/react-router-devtools').then((m) => ({
        default: m.TanStackRouterDevtools,
      })),
    )
  : null;

export function QueryDevtools() {
  if (!ReactQueryDevtools) return null;
  return (
    <Suspense fallback={null}>
      <ReactQueryDevtools buttonPosition="bottom-left" />
    </Suspense>
  );
}

export function RouterDevtools() {
  if (!TanStackRouterDevtools) return null;
  return (
    <Suspense fallback={null}>
      <TanStackRouterDevtools position="bottom-right" />
    </Suspense>
  );
}
