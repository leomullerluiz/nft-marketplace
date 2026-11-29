/**
 * Telas provisórias da SPEC-07, substituídas pelas specs 09–18. Os links
 * reproduzem o fluxo principal até o pedido.
 */
import { PlaceholderPage } from './shared/placeholder-page';

export function OrderStatusPage({ orderId }: { orderId: string }) {
  return (
    <PlaceholderPage
      title={`Pedido ${orderId}`}
      spec="SPEC-18"
      mobileBack={{ to: '/', title: 'Pedido' }}
    />
  );
}
