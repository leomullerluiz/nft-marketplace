import { Skeleton } from '@/components/ui/skeleton';
import type { QuoteItem } from '@/contracts';
import { cn } from '@/lib/utils';
import { EthAmount } from '../shared/eth-amount';

export interface CheckoutItemsProps {
  /** Itens da cotação (valores como o servidor devolveu). */
  items: QuoteItem[] | undefined;
  refreshing?: boolean;
  className?: string;
}

/** "Seus NFTs" no pagamento: nome, edição, "(x 2)" e subtotal da linha. */
export function CheckoutItems({ items, refreshing = false, className }: CheckoutItemsProps) {
  if (!items) {
    return (
      <div aria-busy="true" className={cn('grid gap-3', className)}>
        <span className="sr-only">Carregando itens…</span>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  return (
    <ul
      aria-label="Itens do pedido"
      aria-busy={refreshing || undefined}
      className={cn('grid gap-3 border-b border-border pb-5', className)}
    >
      {items.map((item) => (
        <li
          key={`${item.nftId}:${item.editionId}`}
          className="flex items-baseline justify-between gap-4"
        >
          <span className="grid min-w-0">
            <span className="truncate font-bold">
              {item.name}{' '}
              <span className="font-normal text-muted-foreground">(x {item.quantity})</span>
            </span>
            <span className="text-caption text-muted-foreground">Edição {item.editionLabel}</span>
          </span>
          <span className={cn('tabular-nums', refreshing && 'skeleton rounded-sm')}>
            <EthAmount value={item.lineTotal} />
          </span>
        </li>
      ))}
    </ul>
  );
}
