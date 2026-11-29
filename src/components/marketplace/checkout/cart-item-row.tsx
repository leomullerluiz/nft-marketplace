import { Link } from '@tanstack/react-router';
import { AlertCircle, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import type { CartItem } from '@/contracts';
import { type EthString } from '@/lib/eth';
import { cn } from '@/lib/utils';
import { EthAmount } from '../shared/eth-amount';
import { PriceTag } from '../catalog/price-tag';
import { QuantityStepper } from '../product/quantity-stepper';

export interface CartItemRowProps {
  item: CartItem;
  /** `row` (tabela, desktop) ou `card` (mobile). */
  variant?: 'row' | 'card';
  /** Total da linha vindo da cotação (o cliente não multiplica). */
  lineTotal?: EthString;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
  /** Alteração de quantidade aguardando o servidor. */
  updating?: boolean;
  removing?: boolean;
}

function issueOf<C extends CartItem['issues'][number]['code']>(item: CartItem, code: C) {
  return item.issues.find((issue) => issue.code === code) as
    Extract<CartItem['issues'][number], { code: C }> | undefined;
}

/** Avisos da linha: preço mudou, estoque insuficiente, edição esgotada. */
function LineIssues({
  item,
  onQuantityChange,
  onRemove,
}: Pick<CartItemRowProps, 'item' | 'onQuantityChange' | 'onRemove'>) {
  const insufficient = issueOf(item, 'INSUFFICIENT_AVAILABILITY');
  const soldOut = issueOf(item, 'EDITION_SOLD_OUT');
  if (!insufficient && !soldOut) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-2 rounded-md border border-coral bg-secondary px-3 py-2 text-caption"
    >
      <AlertCircle aria-hidden="true" className="size-4 text-coral" />
      {soldOut ? (
        <>
          Edição esgotada.
          <Button variant="link" size="sm" onClick={onRemove}>
            Remover
          </Button>
        </>
      ) : (
        <>
          Restam {insufficient!.available} {insufficient!.available === 1 ? 'unidade' : 'unidades'}.
          <Button
            variant="link"
            size="sm"
            onClick={() => onQuantityChange(insufficient!.available)}
          >
            Ajustar para {insufficient!.available}
          </Button>
        </>
      )}
    </div>
  );
}

function Price({ item }: { item: CartItem }) {
  const changed = issueOf(item, 'PRICE_CHANGED');
  return (
    <div className="grid justify-items-start gap-1">
      {changed && <Badge variant="secondary">Preço atualizado</Badge>}
      <PriceTag value={item.unitPrice} oldValue={changed ? changed.previousPrice : undefined} />
    </div>
  );
}

/** Linha do carrinho: arte, nome, edição, preço, quantidade, total e remover. */
export function CartItemRow({
  item,
  variant = 'row',
  lineTotal,
  onQuantityChange,
  onRemove,
  updating = false,
  removing = false,
}: CartItemRowProps) {
  const max = Math.max(1, Math.min(item.available, item.maxPerOrder));
  const soldOut = item.available === 0;
  const stepper = (
    <QuantityStepper
      value={item.quantity}
      max={Math.max(max, item.quantity)}
      onChange={onQuantityChange}
      disabled={soldOut || removing}
      label={`Quantidade de ${item.nft.name}`}
      size={variant === 'card' ? 'sm' : 'default'}
    />
  );
  const removeButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`Remover ${item.nft.name}`}
      disabled={removing}
      onClick={onRemove}
    >
      <Trash2 />
    </Button>
  );
  const art = (
    <img
      src={item.nft.image.src}
      alt=""
      width={item.nft.image.width}
      height={item.nft.image.height}
      loading="lazy"
      className={cn('shrink-0 rounded-md object-cover', variant === 'card' ? 'size-24' : 'size-16')}
    />
  );
  const name = (
    <Link
      to="/nft/$nftId"
      params={{ nftId: item.nftId }}
      search={{ edicao: item.editionId }}
      className="font-bold hover:underline"
    >
      {item.nft.name}
    </Link>
  );
  const total = (
    <span
      aria-busy={updating || undefined}
      className={cn('font-bold tabular-nums', updating && 'skeleton rounded-sm')}
    >
      {lineTotal ? <EthAmount value={lineTotal} /> : '—'}
    </span>
  );

  if (variant === 'card') {
    return (
      <article
        data-cart-item={item.id}
        aria-label={item.nft.name}
        className={cn(
          'relative grid gap-3 rounded-lg border border-border bg-card p-3',
          removing && 'opacity-60',
        )}
      >
        <div className="flex gap-3">
          {art}
          <div className="grid min-w-0 flex-1 content-start gap-1 pr-8">
            <h2 className="truncate text-body">{name}</h2>
            <p className="text-caption text-muted-foreground">Edição: {item.editionLabel}</p>
            <Price item={item} />
          </div>
          <div className="absolute right-1 top-1">{removeButton}</div>
        </div>
        <div className="flex items-center justify-between gap-2">
          {stepper}
          <p className="text-caption">
            <span className="text-muted-foreground">Total: </span>
            {total}
          </p>
        </div>
        <LineIssues item={item} onQuantityChange={onQuantityChange} onRemove={onRemove} />
      </article>
    );
  }

  return (
    <TableRow data-cart-item={item.id} className={cn(removing && 'opacity-60')}>
      <TableCell>
        <div className="flex items-center gap-3">
          {art}
          <div className="grid gap-0.5">
            {name}
            <span className="text-caption text-muted-foreground">
              {item.nft.tokenId} · Edição {item.editionLabel}
            </span>
          </div>
        </div>
        <div className="mt-2 empty:hidden">
          <LineIssues item={item} onQuantityChange={onQuantityChange} onRemove={onRemove} />
        </div>
      </TableCell>
      <TableCell>
        <Price item={item} />
      </TableCell>
      <TableCell>{stepper}</TableCell>
      <TableCell className="text-right">{total}</TableCell>
      <TableCell className="w-12 text-right">{removeButton}</TableCell>
    </TableRow>
  );
}
