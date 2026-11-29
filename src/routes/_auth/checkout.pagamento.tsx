import { createFileRoute, redirect } from '@tanstack/react-router';
// Módulos específicos (não o índice): guard e loader ficam no bundle inicial.
import { hasCheckoutItems } from '@/facades/checkout/checkout-guard';
import { attemptOrderId } from '@/facades/orders/attempt-store';
import { notify } from '@/lib/notify';
import { CheckoutPage } from '@/pages/checkout/checkout-page';

export const Route = createFileRoute('/_auth/checkout/pagamento')({
  beforeLoad: async ({ context, preload }) => {
    // Pedido já criado e ainda acompanhado: volta para ele (nunca uma segunda compra).
    const orderId = attemptOrderId(context.user.id);
    if (orderId) throw redirect({ to: '/pedidos/$orderId', params: { orderId }, replace: true });
    if (await hasCheckoutItems(context.queryClient, context.user.id)) return;
    if (!preload) notify.info('Seu carrinho está vazio. Adicione um NFT para ir ao pagamento.');
    throw redirect({ to: '/carrinho', replace: true });
  },
  head: () => ({ meta: [{ title: 'Pagamento — Kurio' }] }),
  staticData: { nav: 'mercado', mobileNav: false },
  component: CheckoutPage,
});
