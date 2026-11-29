import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { PageContainer } from '@/components/layout/basics';
import { MobileTopBar } from '@/components/layout/mobile-top-bar';
import {
  SimulatedTxDetails,
  SimulatedTxDialog,
  TransactionReceipt,
} from '@/components/marketplace/checkout';
import { ErrorState } from '@/components/marketplace/shared/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { WIDE_QUERY } from '@/facades/catalog';
import { useOrderFacade } from '@/facades/orders';
import { useMediaQuery } from '@/lib/use-media-query';

/** `/pedidos/$orderId`: pendente, confirmado (recibo em diálogo no desktop) ou recusado. */
export function OrderStatusPage({ orderId }: { orderId: string }) {
  const order = useOrderFacade(orderId);
  const wide = useMediaQuery(WIDE_QUERY);
  const navigate = useNavigate();
  const titleId = useId();
  const [receiptOpen, setReceiptOpen] = useState(true);
  const [txOpen, setTxOpen] = useState(false);
  const data = order.data;
  const receiptInDialog = data?.status === 'confirmed' && wide;
  // Recibo como página (mobile, outros estados): a transação abre em diálogo.
  const txDialog = data?.txHash && !receiptInDialog && (
    <SimulatedTxDialog
      open={txOpen}
      onOpenChange={setTxOpen}
      txHash={data.txHash}
      network={data.network}
    />
  );

  const receipt = data && (
    <TransactionReceipt
      order={data}
      titleId={titleId}
      onViewTransaction={() => setTxOpen(true)}
      onRetry={() => void navigate({ to: '/checkout/pagamento' })}
      onBackToCart={() => void navigate({ to: '/carrinho' })}
      className={wide && data.status === 'confirmed' ? 'border-0' : undefined}
    />
  );

  // Voltando da transação para o recibo, o foco volta ao "Ver no Etherscan".
  const refocusViewTx = useRef(false);
  const closeTransaction = () => {
    refocusViewTx.current = true;
    setTxOpen(false);
  };
  // Indo para a transação (no diálogo), o foco vai para o título dela.
  const txTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (txOpen) txTitle.current?.focus();
  }, [txOpen]);
  useEffect(() => {
    if (txOpen || !refocusViewTx.current) return;
    refocusViewTx.current = false;
    document.querySelector<HTMLElement>('[data-view-transaction]')?.focus();
  }, [txOpen]);

  let content;
  if (order.view === 'loading') {
    content = <Skeleton className="h-80 w-full" />;
  } else if (!data) {
    content = (
      <ErrorState
        title="Não foi possível carregar o pedido"
        description={order.error?.message}
        onRetry={order.retry}
      />
    );
  } else if (data.status === 'confirmed' && wide) {
    content = (
      <div className="grid justify-items-start gap-4">
        <p className="text-body-lg">Pagamento confirmado. Seus NFTs estão na sua carteira.</p>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={() => setReceiptOpen(true)}>
            Ver recibo
          </Button>
          <Button asChild variant="link">
            <Link to="/">Voltar ao início</Link>
          </Button>
        </div>
        <Dialog
          open={receiptOpen}
          onOpenChange={(open) => {
            setReceiptOpen(open);
            if (!open) void navigate({ to: '/' });
          }}
        >
          <DialogContent
            className="max-h-[92dvh] max-w-[28rem] overflow-y-auto p-0"
            // Recibo já é um diálogo: a transação troca o conteúdo (sem empilhar
            // diálogos, que não repassavam o Esc). Esc na transação volta ao recibo.
            onEscapeKeyDown={(event) => {
              if (!txOpen) return;
              event.preventDefault();
              closeTransaction();
            }}
          >
            {txOpen && data.txHash ? (
              <div className="grid gap-4 p-6">
                <DialogTitle ref={txTitle} tabIndex={-1} className="focus:outline-none">
                  Transação simulada
                </DialogTitle>
                <DialogDescription>
                  Dados da transação desta compra de demonstração.
                </DialogDescription>
                <SimulatedTxDetails txHash={data.txHash} network={data.network} />
                <Button type="button" variant="outline" onClick={closeTransaction}>
                  Voltar ao recibo
                </Button>
              </div>
            ) : (
              <>
                <DialogTitle className="sr-only">Pedido {data.number} confirmado</DialogTitle>
                <DialogDescription className="sr-only">Recibo da compra</DialogDescription>
                {receipt}
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  } else {
    content = receipt;
  }

  return (
    <>
      <MobileTopBar title="Pedido" backTo="/" />
      <PageContainer className="mx-auto grid w-full max-w-2xl grid-cols-[minmax(0,1fr)] gap-6">
        <h1 className="text-display-sm max-md:sr-only">
          {data ? `Pedido ${data.number}` : 'Pedido'}
        </h1>
        {content}
      </PageContainer>
      {txDialog}
    </>
  );
}
