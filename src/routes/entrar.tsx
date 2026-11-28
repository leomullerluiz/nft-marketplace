import { createFileRoute, redirect } from '@tanstack/react-router';
import { loginSearchSchema } from '@/app/search-params';
import { safeRedirect } from '@/lib/safe-redirect';
import { LoginPage } from '@/pages/placeholders';

export const Route = createFileRoute('/entrar')({
  validateSearch: loginSearchSchema,
  // Quem já está logado volta para onde ia (só caminhos internos).
  beforeLoad: ({ context, search }) => {
    if (context.session.status === 'authenticated') {
      throw redirect({ href: safeRedirect(search.redirect), replace: true });
    }
  },
  head: () => ({ meta: [{ title: 'Entrar — Kurio' }] }),
  staticData: { nav: null, mobileNav: false },
  component: LoginRoute,
});

function LoginRoute() {
  const { redirect: target, motivo } = Route.useSearch();
  return <LoginPage redirect={target} sessionExpired={motivo === 'sessao-expirada'} />;
}
