import { createFileRoute, redirect } from '@tanstack/react-router';
import { hasCheckoutItems } from '@/facades/checkout';
import { notify } from '@/lib/notify';
import { CheckoutPage } from '@/pages/checkout/checkout-page';

export const Route = createFileRoute('/_auth/checkout/pagamento')({
  // Tentativa de pedido pendente → `/pedidos/$orderId`: SPEC-18.
  beforeLoad: async ({ context, preload }) => {
    if (await hasCheckoutItems(context.queryClient, context.user.id)) return;
    if (!preload) notify.info('Seu carrinho está vazio. Adicione um NFT para ir ao pagamento.');
    throw redirect({ to: '/carrinho', replace: true });
  },
  head: () => ({ meta: [{ title: 'Pagamento — Kurio' }] }),
  staticData: { nav: 'mercado', mobileNav: false },
  component: CheckoutPage,
});
