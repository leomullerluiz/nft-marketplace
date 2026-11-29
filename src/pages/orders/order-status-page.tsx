import { Link, useNavigate } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { PageContainer } from '@/components/layout/basics';
import { MobileTopBar } from '@/components/layout/mobile-top-bar';
import { SimulatedTxDialog, TransactionReceipt } from '@/components/marketplace/checkout';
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
  // Dentro do diálogo do recibo quando ele está aberto (diálogos aninhados: Esc fecha o de cima).
  const txDialog = data?.txHash && (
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
          <DialogContent className="max-h-[92dvh] max-w-[28rem] overflow-y-auto p-0">
            <DialogTitle className="sr-only">Pedido {data.number} confirmado</DialogTitle>
            <DialogDescription className="sr-only">Recibo da compra</DialogDescription>
            {receipt}
            {txDialog}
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
      {!(data?.status === 'confirmed' && wide) && txDialog}
    </>
  );
}
