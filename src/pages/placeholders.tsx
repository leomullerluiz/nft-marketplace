/**
 * Telas provisórias da SPEC-07, substituídas pelas specs 09–18. Os links
 * reproduzem o fluxo principal: início → detalhe → carrinho → pagamento
 * (protegido) → pedido.
 */
import { PlaceholderPage } from './shared/placeholder-page';

export function CheckoutPage() {
  return (
    <PlaceholderPage
      title="Pagamento"
      spec="SPEC-17"
      mobileBack={{ to: '/carrinho', title: 'Pagamento com carteira' }}
    />
  );
}

export function OrderStatusPage({ orderId }: { orderId: string }) {
  return (
    <PlaceholderPage
      title={`Pedido ${orderId}`}
      spec="SPEC-18"
      mobileBack={{ to: '/', title: 'Pedido' }}
    />
  );
}

export function ProfilePage() {
  return <PlaceholderPage title="Perfil do colecionador" spec="SPEC-14" />;
}

export function WalletsPage() {
  return <PlaceholderPage title="Carteiras" spec="SPEC-15" />;
}
