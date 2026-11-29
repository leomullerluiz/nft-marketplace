import { Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { SearchX, ShieldAlert, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageContainer } from '@/components/layout/basics';
import { NftCard } from '@/components/marketplace/catalog';
import { Button } from '@/components/ui/button';
import { useNftSuggestions } from '@/facades/nft';

function StatusPage({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <PageContainer className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-card text-accent-foreground">
        {icon}
      </span>
      <h1 className="text-display-sm">{title}</h1>
      <p className="max-w-md text-body text-muted-foreground">{description}</p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">{children}</div>
    </PageContainer>
  );
}

/** 404 global: rota inexistente. */
export function NotFoundPage() {
  return (
    <StatusPage
      icon={<SearchX aria-hidden="true" className="size-8" />}
      title="Página não encontrada"
      description="O endereço que você abriu não existe ou foi movido."
    >
      <Button asChild>
        <Link to="/">Voltar ao início</Link>
      </Button>
      <Button asChild variant="link">
        <Link to="/carrinho">Ir para o carrinho</Link>
      </Button>
    </StatusPage>
  );
}

/** 404 por recurso: NFT inexistente (link antigo ou digitado errado). */
export function NftNotFoundPage() {
  return (
    <>
      <NftNotFoundStatus />
      <NftSuggestions />
    </>
  );
}

function NftNotFoundStatus() {
  return (
    <StatusPage
      icon={<SearchX aria-hidden="true" className="size-8" />}
      title="NFT não encontrado"
      description="Este NFT não existe ou não está mais listado na Kurio."
    >
      <Button asChild>
        <Link to="/" hash="catalogo">
          Voltar ao catálogo
        </Link>
      </Button>
    </StatusPage>
  );
}

/** Sugestões do catálogo abaixo do 404 do NFT. */
function NftSuggestions() {
  const suggestions = useNftSuggestions();
  if (suggestions.length === 0) return null;
  return (
    <PageContainer className="grid gap-6 pt-0">
      <h2 className="text-heading">Talvez você goste</h2>
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {suggestions.map((nft) => (
          <li key={nft.id}>
            <NftCard nft={nft} variant="compact" />
          </li>
        ))}
      </ul>
    </PageContainer>
  );
}

/** 404 por recurso: pedido inexistente. */
export function OrderNotFoundPage() {
  return (
    <StatusPage
      icon={<SearchX aria-hidden="true" className="size-8" />}
      title="Pedido não encontrado"
      description="Não encontramos este pedido. Confira o endereço ou volte ao início."
    >
      <Button asChild>
        <Link to="/">Voltar ao início</Link>
      </Button>
      <Button asChild variant="link">
        <Link to="/carrinho">Ir para o carrinho</Link>
      </Button>
    </StatusPage>
  );
}

/** 403: pedido de outra conta (ou acesso negado pelo servidor). */
export function OrderForbiddenPage() {
  return (
    <StatusPage
      icon={<ShieldAlert aria-hidden="true" className="size-8" />}
      title="Este pedido não pertence à sua conta"
      description="Entre com a conta que fez a compra para ver o pedido."
    >
      <Button asChild>
        <Link to="/">Voltar ao início</Link>
      </Button>
      <Button asChild variant="link">
        <Link to="/carrinho">Ir para o carrinho</Link>
      </Button>
    </StatusPage>
  );
}

/** Erro inesperado ao carregar a rota (rede, servidor): tenta de novo sem recarregar. */
export function RouteErrorPage({ error }: ErrorComponentProps) {
  const router = useRouter();
  const message =
    error instanceof Error && error.message ? error.message : 'Tente novamente em instantes.';
  return (
    <StatusPage
      icon={<TriangleAlert aria-hidden="true" className="size-8" />}
      title="Não foi possível carregar esta página"
      description={message}
    >
      <Button onClick={() => void router.invalidate()}>Tentar novamente</Button>
      <Button asChild variant="link">
        <Link to="/">Voltar ao início</Link>
      </Button>
    </StatusPage>
  );
}
