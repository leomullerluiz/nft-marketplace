import { CircleX, Mail } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { NETWORK_LABELS, WALLET_PROVIDER_LABELS, type Order } from '@/contracts';
import { formatEth, isZero, type EthString } from '@/lib/eth';
import { cn } from '@/lib/utils';
import { AddressText } from '../shared/address-text';

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export interface TransactionReceiptProps {
  /** Snapshot do pedido: o recibo nunca lê o catálogo. */
  order: Order;
  /** Título com id próprio (o `Dialog` usa como nome acessível). */
  titleId?: string;
  /** "Ver no Etherscan" (abre a transação simulada). */
  onViewTransaction?: () => void;
  /** Recusado: "Tentar novamente" e "Voltar ao carrinho". */
  onRetry?: () => void;
  onBackToCart?: () => void;
  className?: string;
}

function Amount({ value }: { value: EthString }) {
  return <span className="whitespace-nowrap tabular-nums">{formatEth(value)}</span>;
}

function Band({ children }: { children: ReactNode }) {
  return (
    <dl className="grid gap-3 rounded-lg bg-secondary p-4 text-body sm:grid-cols-2">{children}</dl>
  );
}

function BandItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-bold">{children}</dd>
    </div>
  );
}

function walletName(order: Order) {
  return `${order.wallet.label} · ${WALLET_PROVIDER_LABELS[order.wallet.provider]}`;
}

function Pending({ order, titleId }: { order: Order; titleId: string }) {
  return (
    <div className="grid justify-items-center gap-4 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-secondary text-accent-foreground">
        <Spinner className="size-8" />
      </span>
      <h2 id={titleId} className="text-heading">
        Aguardando confirmação na rede {NETWORK_LABELS[order.network]}
      </h2>
      <Band>
        <BandItem label="Pedido">{order.number}</BandItem>
        <BandItem label="Carteira">{walletName(order)}</BandItem>
        <BandItem label="Total">
          <Amount value={order.total} />
        </BandItem>
      </Band>
      <p className="max-w-prose text-body text-muted-foreground">
        Você pode fechar esta página; o pedido continua sendo processado.
      </p>
    </div>
  );
}

function Confirmed({
  order,
  titleId,
  onViewTransaction,
}: {
  order: Order;
  titleId: string;
  onViewTransaction?: () => void;
}) {
  const detailsId = useId();
  return (
    <div className="grid gap-5">
      <div className="grid justify-items-center gap-3 text-center">
        <span className="flex size-16 flex-col items-center justify-center rounded-full bg-secondary text-accent-foreground">
          <Mail aria-hidden="true" className="size-7" />
          <span aria-hidden="true" className="text-[0.5rem] font-bold tracking-widest">
            THANK YOU
          </span>
        </span>
        <h2 id={titleId} className="text-heading">
          Seus NFTs agora estão na sua carteira
        </h2>
      </div>
      <Band>
        <BandItem label="ID da transação">
          {order.txHash && (
            <AddressText address={order.txHash} copyLabel="Copiar ID da transação" />
          )}
        </BandItem>
        <BandItem label="Data">{dateFormat.format(new Date(order.updatedAt))}</BandItem>
        <BandItem label="Total">
          <Amount value={order.total} />
        </BandItem>
        <BandItem label="Carteira">{WALLET_PROVIDER_LABELS[order.wallet.provider]}</BandItem>
      </Band>
      <section aria-labelledby={detailsId} className="grid gap-3">
        <h3 id={detailsId} className="text-body-lg font-bold">
          Detalhes da transação
        </h3>
        <table className="w-full text-body">
          <caption className="sr-only">NFTs comprados, edições e subtotal por linha</caption>
          <thead>
            <tr className="text-left text-caption text-muted-foreground">
              <th scope="col" className="pb-2 font-normal">
                NFTs
              </th>
              <th scope="col" className="pb-2 font-normal">
                Edições
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                Subtotal
              </th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={`${item.nftId}:${item.editionId}`} className="border-t border-border">
                <td className="py-2 pr-2">
                  {item.name} <span className="text-muted-foreground">(x {item.quantity})</span>
                </td>
                <td className="py-2 pr-2">{item.editionLabel}</td>
                <td className="py-2 text-right">
                  <Amount value={item.lineTotal} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="grid gap-2 border-t border-border pt-3 text-body">
          {!isZero(order.discount) && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">
                Desconto{order.coupon ? ` (${order.coupon.code})` : ''}
              </dt>
              <dd>
                − <Amount value={order.discount} />
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Taxa de rede</dt>
            <dd>
              <Amount value={order.networkFee} />
            </dd>
          </div>
          <div className="flex justify-between gap-4 text-body-lg font-bold">
            <dt>Total</dt>
            <dd className="text-accent-foreground">
              <Amount value={order.total} />
            </dd>
          </div>
        </dl>
      </section>
      <p className="text-caption text-muted-foreground">
        Transação confirmada na {NETWORK_LABELS[order.network]}. Os NFTs foram enviados para a
        carteira {order.wallet.label}.
      </p>
      {onViewTransaction && (
        <Button type="button" variant="outline" onClick={onViewTransaction}>
          Ver no Etherscan
        </Button>
      )}
    </div>
  );
}

function Rejected({
  order,
  titleId,
  onRetry,
  onBackToCart,
}: {
  order: Order;
  titleId: string;
  onRetry?: () => void;
  onBackToCart?: () => void;
}) {
  return (
    <div className="grid justify-items-center gap-4 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-secondary text-destructive-text">
        <CircleX aria-hidden="true" className="size-8" />
      </span>
      <h2 id={titleId} className="text-heading">
        Pagamento recusado
      </h2>
      <p className="text-body-lg">{order.failureReason}</p>
      <p className="text-body text-muted-foreground">
        Seus itens continuam no carrinho. Pedido {order.number}.
      </p>
      <div className="grid w-full gap-2 sm:w-auto sm:grid-flow-col">
        {onRetry && (
          <Button type="button" onClick={onRetry}>
            Tentar novamente
          </Button>
        )}
        {onBackToCart && (
          <Button type="button" variant="outline" onClick={onBackToCart}>
            Voltar ao carrinho
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Recibo da compra a partir do snapshot do pedido: `pending` (aguardando a
 * rede), `confirmed` (como no Figma, com a barra laranja na base) e `rejected`
 * (motivo e caminhos de volta).
 */
export function TransactionReceipt({
  order,
  titleId: titleIdProp,
  onViewTransaction,
  onRetry,
  onBackToCart,
  className,
}: TransactionReceiptProps) {
  const ownId = useId();
  const titleId = titleIdProp ?? ownId;
  let body;
  if (order.status === 'pending') body = <Pending order={order} titleId={titleId} />;
  else if (order.status === 'confirmed') {
    body = <Confirmed order={order} titleId={titleId} onViewTransaction={onViewTransaction} />;
  } else {
    body = (
      <Rejected order={order} titleId={titleId} onRetry={onRetry} onBackToCart={onBackToCart} />
    );
  }
  return (
    <article
      aria-labelledby={titleId}
      aria-busy={order.status === 'pending' || undefined}
      className={cn(
        'relative grid overflow-hidden rounded-lg border border-border bg-card p-6 pb-8',
        className,
      )}
    >
      {body}
      {order.status === 'confirmed' && (
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2 bg-primary" />
      )}
    </article>
  );
}
