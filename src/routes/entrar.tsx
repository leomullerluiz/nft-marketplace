import { createFileRoute, redirect } from '@tanstack/react-router';
import { loginSearchSchema } from '@/app/search-params';
import { safeRedirect } from '@/lib/safe-redirect';
import { HomePage } from '@/pages/home/home-page';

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
  // A Início fica ao fundo; o diálogo (AppShell) mostra o formulário.
  component: HomePage,
});
