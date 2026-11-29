import { Link } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { ShoppingBag } from 'lucide-react';
import { PageContainer } from '@/components/layout/basics';
import { MobileTopBar } from '@/components/layout/mobile-top-bar';
import { CartItemRow, CartSkeleton, OrderSummary } from '@/components/marketplace/checkout';
import { ErrorState } from '@/components/marketplace/shared/states';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCaption,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { CartItem, Quote } from '@/contracts';
import { useCartFacade } from '@/facades/cart';
import { WIDE_QUERY } from '@/facades/catalog';
import { useFavoritesFacade } from '@/facades/favorites';
import { useTrendingNfts } from '@/facades/nft';
import { useQuoteFacade } from '@/facades/quote';
import { useMediaQuery } from '@/lib/use-media-query';
import { NftCarousel } from '../shared/nft-carousel';

const BLOCKED_REASON = 'Resolva os itens indisponíveis acima para continuar.';

const COUPON_MESSAGES: Record<string, string> = {
  COUPON_INVALID: 'Código promocional inválido.',
  COUPON_EXPIRED: 'Este código expirou.',
};

/** Total da linha vindo da cotação (mesma NFT + edição). */
function lineTotalOf(quote: Quote | undefined, item: CartItem) {
  return quote?.items.find((line) => line.nftId === item.nftId && line.editionId === item.editionId)
    ?.lineTotal;
}

/** Carrinho: itens com quantidade e remoção, cupom e resumo da cotação. */
export function CartPage() {
  const cart = useCartFacade();
  const quote = useQuoteFacade();
  const trending = useTrendingNfts();
  const favorites = useFavoritesFacade();
  const wide = useMediaQuery(WIDE_QUERY);
  const items = cart.data?.items ?? [];
  const updating = Object.keys(cart.pending.update).length > 0;

  const summary = (
    <OrderSummary
      variant={wide ? 'desktop' : 'mobile'}
      quote={quote.data}
      loading={quote.view === 'loading'}
      refreshing={quote.isStale || quote.isRefreshing || updating}
      ctaTo="/checkout/pagamento"
      blockedReason={cart.hasBlockingIssues ? BLOCKED_REASON : null}
      promo={{
        appliedCode: cart.data?.coupon?.code ?? null,
        onApply: cart.applyCoupon,
        onRemove: () => void cart.removeCoupon(),
        onEdit: cart.clearCouponError,
        pending: cart.pending.coupon,
        error: cart.couponError
          ? (COUPON_MESSAGES[cart.couponError.code] ?? cart.couponError.message)
          : null,
      }}
      footer={
        <Button asChild variant="link" className="justify-self-center">
          <Link to="/" hash="catalogo">
            Continuar explorando
          </Link>
        </Button>
      }
    />
  );

  // Remover: o foco vai para a próxima linha (ou a anterior); sem linhas, para o título.
  const titleRef = useRef<HTMLHeadingElement>(null);
  const focusAfterRemove = useRef<string | null | undefined>(undefined);
  const removeItem = (item: CartItem) => {
    const index = items.findIndex((entry) => entry.id === item.id);
    focusAfterRemove.current = (items[index + 1] ?? items[index - 1])?.id ?? null;
    void cart.removeItem(item.id);
  };
  useEffect(() => {
    const target = focusAfterRemove.current;
    if (target === undefined) return;
    focusAfterRemove.current = undefined;
    const row = target ? document.querySelector<HTMLElement>(`[data-cart-item="${target}"]`) : null;
    const focusable = row?.querySelector<HTMLElement>('a[href], button:not([disabled])');
    (focusable ?? titleRef.current)?.focus();
  }, [cart.data?.items]);

  const rowProps = (item: CartItem) => ({
    item,
    lineTotal: lineTotalOf(quote.data, item),
    onQuantityChange: (quantity: number) => void cart.updateQuantity(item.id, quantity),
    onRemove: () => removeItem(item),
    updating: Boolean(cart.pending.update[item.id]) || quote.isStale,
    removing: Boolean(cart.pending.remove[item.id]),
  });

  let content;
  if (cart.view === 'loading') content = <CartSkeleton />;
  else if (cart.view === 'error') {
    content = (
      <ErrorState
        title="Não foi possível carregar o carrinho"
        description={cart.error?.message}
        onRetry={cart.retry}
      />
    );
  } else if (cart.view === 'empty') {
    content = (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-accent-foreground">
          <ShoppingBag aria-hidden="true" />
        </span>
        <p className="text-body-lg">Seu carrinho está vazio</p>
        <Button asChild>
          <Link to="/" hash="catalogo">
            Explorar NFTs
          </Link>
        </Button>
      </div>
    );
  } else if (wide) {
    content = (
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
        <Table>
          <TableCaption className="sr-only">
            Itens do carrinho, com preço, quantidade e total por linha
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">NFTs</TableHead>
              <TableHead scope="col">Preço</TableHead>
              <TableHead scope="col">Edições</TableHead>
              <TableHead scope="col" className="text-right">
                Total
              </TableHead>
              <TableHead scope="col" className="w-12">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <CartItemRow key={item.id} {...rowProps(item)} />
            ))}
          </TableBody>
        </Table>
        <div className="lg:sticky lg:top-6">{summary}</div>
      </div>
    );
  } else {
    content = (
      <>
        <ul aria-label="Itens do carrinho" className="grid gap-3">
          {items.map((item) => (
            <li key={item.id}>
              <CartItemRow variant="card" {...rowProps(item)} />
            </li>
          ))}
        </ul>
        {summary}
      </>
    );
  }

  return (
    <>
      <MobileTopBar title="Carrinho" />
      {/* Mobile: espaço para o resumo fixo no rodapé. */}
      <PageContainer className="grid grid-cols-[minmax(0,1fr)] gap-8 max-md:pb-56">
        {wide && (
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to="/">Início</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to="/" hash="catalogo">
                    Mercado
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Carrinho</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        )}
        <h1 ref={titleRef} tabIndex={-1} className="text-display-sm focus:outline-none">
          Carrinho de NFTs
        </h1>
        {content}
        <NftCarousel
          title="Colecionadores também viram"
          items={trending.items}
          isLoading={trending.isLoading}
          isFavorite={favorites.isFavorite}
          pendingIds={favorites.pendingIds}
          onFavorite={(item) => void favorites.toggle(item.id, item.name, item)}
        />
      </PageContainer>
    </>
  );
}
