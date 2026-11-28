import { createFileRoute } from '@tanstack/react-router';
import { CheckoutPage } from '@/pages/placeholders';

export const Route = createFileRoute('/_auth/checkout/pagamento')({
  head: () => ({ meta: [{ title: 'Pagamento — Kurio' }] }),
  staticData: { nav: 'mercado', mobileNav: false },
  component: CheckoutPage,
});
