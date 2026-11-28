/**
 * Telas provisórias da SPEC-07, substituídas pelas specs 09–18. Os links
 * reproduzem o fluxo principal: início → detalhe → carrinho → pagamento
 * (protegido) → pedido.
 */
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { PlaceholderPage } from './shared/placeholder-page';

export function HomePage() {
  return (
    <PlaceholderPage
      title="Seja dono do futuro da arte digital"
      spec="SPEC-10"
      description="Descubra NFTs selecionados de criadores emergentes e consagrados."
    >
      <Button asChild>
        <Link to="/nft/$nftId" params={{ nftId: 'emerald-ape-042' }}>
          Ver Emerald Ape #042
        </Link>
      </Button>
      <Button asChild variant="outline">
        <Link to="/carrinho">Ir para o carrinho</Link>
      </Button>
    </PlaceholderPage>
  );
}

export function NftDetailPage({ name, description }: { name: string; description: string }) {
  return (
    <PlaceholderPage
      title={name}
      spec="SPEC-11"
      description={description}
      mobileBack={{ to: '/', title: 'Detalhes' }}
    >
      <Button asChild>
        <Link to="/carrinho">Ir para o carrinho</Link>
      </Button>
      <Button asChild variant="link">
        <Link to="/">Voltar ao catálogo</Link>
      </Button>
    </PlaceholderPage>
  );
}

export function CartPage() {
  return (
    <PlaceholderPage
      title="Carrinho de NFTs"
      spec="SPEC-13"
      mobileBack={{ to: '/', title: 'Carrinho' }}
    >
      <Button asChild>
        <Link to="/checkout/pagamento">Conectar e finalizar</Link>
      </Button>
      <Button asChild variant="link">
        <Link to="/">Continuar explorando</Link>
      </Button>
    </PlaceholderPage>
  );
}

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

export function FavoritesPage() {
  return <PlaceholderPage title="Lista de interesse" spec="SPEC-12" />;
}
