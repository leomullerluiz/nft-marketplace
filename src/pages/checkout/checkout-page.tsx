import { Link, useNavigate } from '@tanstack/react-router';
import { ChevronDown, MoreVertical, ShoppingBag, Wallet as WalletIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PageContainer } from '@/components/layout/basics';
import { MobileTopBar } from '@/components/layout/mobile-top-bar';
import {
  CartSkeleton,
  CheckoutCollectorForm,
  CheckoutItems,
  OrderReviewDialog,
  OrderSummary,
  WalletConnection,
  WalletSelector,
  type WalletConnectionState,
} from '@/components/marketplace/checkout';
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  NETWORK_LABELS,
  WALLET_PROVIDER_LABELS,
  type CollectorFormValues,
  type Order,
  type Wallet,
} from '@/contracts';
import { WIDE_QUERY } from '@/facades/catalog';
import { useCheckoutFacade, type CheckoutFacade } from '@/facades/checkout';
import { useMediaQuery } from '@/lib/use-media-query';
import { cn } from '@/lib/utils';
import { toReviewChanges } from './review-changes';

const COUPON_MESSAGES: Record<string, string> = {
  COUPON_INVALID: 'Código promocional inválido.',
  COUPON_EXPIRED: 'Este código expirou.',
};

const FIELD_ORDER: (keyof CollectorFormValues)[] = [
  'displayName',
  'username',
  'email',
  'ensName',
  'referralCode',
  'note',
];

const STATUS_TEXT: Record<WalletConnectionState, string> = {
  disconnected: 'Selecionada',
  connecting: 'Conectando…',
  connected: 'Conectada',
  rejected: 'Conexão recusada',
};

/** Estado da conexão da carteira escolhida na rede escolhida. */
function connectionStateOf(checkout: CheckoutFacade): WalletConnectionState {
  const { connection, selectedWalletId, network } = checkout;
  if (connection.walletId !== selectedWalletId || connection.network !== network) {
    return 'disconnected';
  }
  return connection.status;
}

function NoWallets() {
  return (
    <div className="grid justify-items-start gap-3 rounded-lg border border-dashed border-border p-5">
      <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-accent-foreground">
        <WalletIcon aria-hidden="true" className="size-5" />
      </span>
      <p className="text-body-lg font-bold">Cadastre uma carteira para continuar</p>
      <p className="text-body text-muted-foreground">
        A carteira recebe os NFTs comprados e é usada para pagar.
      </p>
      <Button asChild>
        <Link to="/carteiras" search={{ redirect: '/checkout/pagamento' }}>
          Cadastrar carteira
        </Link>
      </Button>
    </div>
  );
}

function WalletMenu({ wallet, checkout }: { wallet: Wallet; checkout: CheckoutFacade }) {
  const selected = wallet.id === checkout.selectedWalletId;
  const connected = selected && checkout.isConnected;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Ações da carteira ${wallet.label}`}>
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onSelect={() => {
            if (connected) void checkout.disconnect();
            else void checkout.connect(wallet.id);
          }}
          disabled={!selected && checkout.connection.status === 'connecting'}
        >
          {connected ? 'Desconectar' : 'Conectar'}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/carteiras" search={{ redirect: '/checkout/pagamento' }}>
            Editar
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function WalletSection({
  checkout,
  withMenu,
  sectionRef,
  headingLevel,
}: {
  checkout: CheckoutFacade;
  withMenu: boolean;
  sectionRef: React.RefObject<HTMLElement>;
  /** h3 dentro do resumo (desktop); h2 solto na página (mobile). */
  headingLevel: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const { wallets, selectedWallet } = checkout;
  const state = connectionStateOf(checkout);
  const busy = checkout.step !== 'editing';

  let body;
  if (wallets.view === 'loading') {
    body = <Skeleton className="h-20 w-full" />;
  } else if (wallets.view === 'error') {
    body = (
      <ErrorState
        title="Não foi possível carregar as carteiras"
        description={wallets.error?.message}
        onRetry={wallets.retry}
      />
    );
  } else if (!selectedWallet) {
    body = <NoWallets />;
  } else {
    body = (
      <>
        <WalletSelector
          wallets={wallets.list}
          value={checkout.selectedWalletId}
          onChange={checkout.selectWallet}
          label="Carteira e rede"
          status={STATUS_TEXT[state]}
          menuFor={
            withMenu ? (wallet) => <WalletMenu wallet={wallet} checkout={checkout} /> : undefined
          }
        />
        <WalletConnection
          status={state}
          walletLabel={selectedWallet.label}
          networkLabel={NETWORK_LABELS[checkout.network]}
          onConnect={() => void checkout.connect()}
          onDisconnect={() => void checkout.disconnect()}
          error={checkout.walletError}
          disabled={busy}
        />
      </>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-labelledby="carteira-e-rede"
      tabIndex={-1}
      className="grid gap-3 focus:outline-none"
    >
      <Heading id="carteira-e-rede" className="text-body-lg font-bold">
        Carteira e rede
      </Heading>
      {body}
    </section>
  );
}

/** Pagamento: dados do colecionador, carteira e rede, resumo e revisão do pedido. */
export function CheckoutPage() {
  const checkout = useCheckoutFacade();
  const { cart, quote, form, review } = checkout;
  const wide = useMediaQuery(WIDE_QUERY);
  const navigate = useNavigate();
  const walletSection = useRef<HTMLElement>(null);
  const [formOpen, setFormOpen] = useState(false);
  const focusFirstError = useRef(false);

  // Mobile: o formulário fica recolhido; com erro, abre e foca o primeiro campo.
  useEffect(() => {
    if (!formOpen || !focusFirstError.current) return;
    focusFirstError.current = false;
    const first = FIELD_ORDER.find((name) => form.getFieldState(name).error);
    if (first) form.setFocus(first);
  }, [formOpen, form]);

  const focusWallets = () => {
    const section = walletSection.current;
    const radio = section?.querySelector<HTMLElement>('[role="radio"][data-state="checked"]');
    (radio ?? section)?.focus();
  };

  const openReview = async () => {
    const result = await checkout.openReview();
    if (result === 'invalid-form' && !wide) {
      focusFirstError.current = true;
      setFormOpen(true);
    }
    if (result === 'no-wallet' || result === 'disconnected') focusWallets();
  };

  const goToOrder = (order: Order | null) => {
    if (order) void navigate({ to: '/pedidos/$orderId', params: { orderId: order.id } });
  };
  const confirm = async () => goToOrder(await checkout.confirm());

  // Refresh durante o envio: reenvia a tentativa salva (mesma chave) e recupera o pedido.
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    void checkout.resumeAttempt().then(goToOrder);
  });

  const items = cart.data?.items ?? [];
  const summary = (
    <OrderSummary
      variant={wide ? 'desktop' : 'mobile'}
      title="Seus NFTs"
      quote={quote.data}
      loading={quote.view === 'loading'}
      refreshing={quote.isStale || quote.isRefreshing}
      ctaLabel="Revisar pedido"
      onCta={() => void openReview()}
      blockedReason={
        cart.hasBlockingIssues ? 'Resolva os itens indisponíveis no carrinho para continuar.' : null
      }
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
      beforeCta={
        wide ? (
          <WalletSection
            checkout={checkout}
            withMenu={false}
            sectionRef={walletSection}
            headingLevel={3}
          />
        ) : undefined
      }
    >
      <CheckoutItems items={quote.data?.items} refreshing={quote.isStale || quote.isRefreshing} />
    </OrderSummary>
  );

  const collectorForm = (
    <CheckoutCollectorForm
      form={form}
      onSubmit={() => void openReview()}
      network={checkout.network}
      networks={checkout.networks}
      onNetworkChange={checkout.setNetwork}
      walletAddress={checkout.selectedWallet?.address ?? null}
      onChangeWallet={checkout.selectedWallet ? focusWallets : undefined}
      disabled={checkout.step === 'submitting'}
    />
  );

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
  } else if (items.length === 0) {
    content = (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-accent-foreground">
          <ShoppingBag aria-hidden="true" />
        </span>
        <p className="text-body-lg">Seu carrinho está vazio</p>
        <Button asChild>
          <Link to="/carrinho">Voltar ao carrinho</Link>
        </Button>
      </div>
    );
  } else if (wide) {
    content = (
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_27rem]">
        <section aria-labelledby="perfil-colecionador" className="grid gap-6">
          <h2 id="perfil-colecionador" className="text-title font-bold">
            Perfil do colecionador
          </h2>
          {collectorForm}
        </section>
        <div className="lg:sticky lg:top-6">{summary}</div>
      </div>
    );
  } else {
    content = (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
        <WalletSection checkout={checkout} withMenu sectionRef={walletSection} headingLevel={2} />
        <Collapsible open={formOpen} onOpenChange={setFormOpen} className="grid gap-4">
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="h-auto w-full justify-between whitespace-normal px-4 py-3 text-left"
            >
              <span className="grid">
                <span className="font-bold">Dados do colecionador</span>
                <span className="text-caption font-normal text-muted-foreground">
                  Nome, usuário e e-mail que vão com o pedido
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className={cn('transition-transform', formOpen && 'rotate-180')}
              />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>{collectorForm}</CollapsibleContent>
        </Collapsible>
        <section aria-label="Seus NFTs" className="grid gap-3">
          <h2 className="text-body-lg font-bold">Seus NFTs</h2>
          <CheckoutItems
            items={quote.data?.items}
            refreshing={quote.isStale || quote.isRefreshing}
          />
        </section>
        {summary}
      </div>
    );
  }

  const wallet = checkout.selectedWallet;
  return (
    <>
      <MobileTopBar title="Pagamento com carteira" backTo="/carrinho" />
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
                <BreadcrumbPage>Pagamento</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        )}
        <h1 className={cn('text-display-sm', !wide && 'sr-only')}>Pagamento</h1>
        {checkout.step === 'submitting' && !review.quote && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-md border border-border bg-card px-4 py-3 text-body"
          >
            <Spinner className="size-5" />
            Verificando seu pedido…
          </p>
        )}
        {checkout.submission.phase === 'failed' && !review.quote && (
          <div
            role="alert"
            className="grid justify-items-start gap-3 rounded-md border border-amber/60 bg-secondary px-4 py-3 text-body"
          >
            Não conseguimos confirmar o envio do seu pedido. Tentar novamente não cria outra compra.
            <Button type="button" onClick={() => void checkout.submission.retry().then(goToOrder)}>
              Tentar novamente
            </Button>
          </div>
        )}
        {content}
      </PageContainer>

      <OrderReviewDialog
        open={checkout.step !== 'editing' && (review.quote !== null || review.loading)}
        onOpenChange={(open) => !open && review.close()}
        variant={wide ? 'dialog' : 'drawer'}
        quote={review.quote}
        loading={review.loading}
        walletLabel={wallet ? `${wallet.label} · ${WALLET_PROVIDER_LABELS[wallet.provider]}` : '—'}
        networkLabel={NETWORK_LABELS[checkout.network]}
        changes={toReviewChanges(review.changes)}
        acknowledged={review.acknowledged}
        onAcknowledge={review.acknowledge}
        stale={review.isStale}
        expired={review.isExpired}
        expiresInMs={review.expiresInMs}
        blocked={review.hasBlockingIssues}
        canConfirm={checkout.canConfirm}
        blockReason={checkout.blockReason}
        submitting={checkout.step === 'submitting'}
        submission={checkout.submission.phase}
        onRetrySubmission={() => void checkout.submission.retry().then(goToOrder)}
        notice={review.notice}
        onConfirm={() => void confirm()}
        onRefresh={() => void review.refresh()}
        onBackToCart={() => {
          review.close();
          void navigate({ to: '/carrinho' });
        }}
      />
    </>
  );
}
