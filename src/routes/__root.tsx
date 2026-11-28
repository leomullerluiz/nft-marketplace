import { createRootRouteWithContext } from '@tanstack/react-router';
import { RouterDevtools } from '@/app/devtools';
import { DEFAULT_TITLE } from '@/app/document-head';
import type { RouterContext } from '@/app/router-context';
import { rootSearchSchema } from '@/app/search-params';
import { NotFoundPage } from '@/pages/not-found/not-found-page';
import { AppShell } from '@/pages/shell/app-shell';

export const Route = createRootRouteWithContext<RouterContext>()({
  // `?auth=entrar|cadastro` abre o diálogo de autenticação (SPEC-09) sobre qualquer tela.
  validateSearch: rootSearchSchema,
  head: () => ({
    meta: [
      { title: DEFAULT_TITLE },
      {
        name: 'description',
        content:
          'Descubra, colecione e compre NFTs de criadores emergentes e consagrados na Kurio.',
      },
    ],
  }),
  component: RootLayout,
  notFoundComponent: NotFoundPage,
});

function RootLayout() {
  return (
    <>
      <AppShell />
      <RouterDevtools />
    </>
  );
}
