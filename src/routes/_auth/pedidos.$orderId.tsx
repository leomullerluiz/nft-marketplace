import { createFileRoute } from '@tanstack/react-router';
import { loadOrder } from '@/facades/orders/order.queries';
import { OrderStatusPage } from '@/pages/orders/order-status-page';
import { OrderForbiddenPage, OrderNotFoundPage } from '@/pages/not-found/not-found-page';

export const Route = createFileRoute('/_auth/pedidos/$orderId')({
  loader: async ({ context, params }) => {
    const result = await loadOrder(context.queryClient, context.user.id, params.orderId);
    return { orderId: params.orderId, access: result.status };
  },
  head: () => ({ meta: [{ title: 'Pedido — Kurio' }] }),
  staticData: { nav: 'mercado', mobileNav: false },
  component: OrderStatusRoute,
});

function OrderStatusRoute() {
  const { orderId, access } = Route.useLoaderData();
  if (access === 'forbidden') return <OrderForbiddenPage />;
  if (access === 'not-found') return <OrderNotFoundPage />;
  return <OrderStatusPage orderId={orderId} />;
}
