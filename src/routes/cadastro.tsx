import { createFileRoute, redirect } from '@tanstack/react-router';
import { signUpSearchSchema } from '@/app/search-params';
import { safeRedirect } from '@/lib/safe-redirect';
import { SignUpPage } from '@/pages/placeholders';

export const Route = createFileRoute('/cadastro')({
  validateSearch: signUpSearchSchema,
  beforeLoad: ({ context, search }) => {
    if (context.session.status === 'authenticated') {
      throw redirect({ href: safeRedirect(search.redirect), replace: true });
    }
  },
  head: () => ({ meta: [{ title: 'Criar conta — Kurio' }] }),
  staticData: { nav: null, mobileNav: false },
  component: SignUpRoute,
});

function SignUpRoute() {
  const { redirect: target } = Route.useSearch();
  return <SignUpPage redirect={target} />;
}
