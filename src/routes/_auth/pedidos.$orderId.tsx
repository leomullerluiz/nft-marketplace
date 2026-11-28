import { createFileRoute, notFound } from '@tanstack/react-router';
import { ensureOrderDetail } from '@/facades/order';
import { OrderNotFoundPage } from '@/pages/not-found/not-found-page';
import { OrderStatusPage } from '@/pages/placeholders';

export const Route = createFileRoute('/_auth/pedidos/$orderId')({
  loader: async ({ context, params }) => {
    const order = await ensureOrderDetail(context.queryClient, context.user.id, params.orderId);
    if (!order) throw notFound();
    return { orderId: order.id };
  },
  head: () => ({ meta: [{ title: 'Pedido — Kurio' }] }),
  staticData: { nav: 'mercado', mobileNav: false },
  notFoundComponent: OrderNotFoundPage,
  component: OrderStatusRoute,
});

function OrderStatusRoute() {
  const { orderId } = Route.useLoaderData();
  return <OrderStatusPage orderId={orderId} />;
}
