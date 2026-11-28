import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';

/**
 * Rotas protegidas: sem sessão, vai para `/entrar` guardando o destino
 * (`?redirect=`), que é restaurado após o login.
 */
export const Route = createFileRoute('/_auth')({
  beforeLoad: ({ context, location }) => {
    if (context.session.status !== 'authenticated') {
      throw redirect({ to: '/entrar', search: { redirect: location.href }, replace: true });
    }
    return { user: context.session.user };
  },
  head: () => ({ meta: [{ name: 'robots', content: 'noindex' }] }),
  component: Outlet,
});
