import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
} from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { Skeleton } from '@/components/ui/skeleton';
import type { Quote } from '@/contracts';
import { formatCountdown } from '@/lib/format';
import { speakNumbers } from '@/lib/eth';
import { useReturnFocus } from '@/lib/use-return-focus';
import { cn } from '@/lib/utils';
import { EthAmount } from '../shared/eth-amount';

/** Mudança já em texto (a página traduz o diff da facade). */
export interface ReviewChangeItem {
  id: string;
  text: string;
  /** "1.19 ETH" → "1.31 ETH". */
  before?: string;
  after?: string;
  tone: 'up' | 'down' | 'blocked' | 'info';
}

export interface OrderReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** `drawer`: gaveta inferior do mobile. */
  variant?: 'dialog' | 'drawer';
  quote: Quote | null;
  /** Nova cotação chegando. */
  loading?: boolean;
  /** "Principal · MetaMask". */
  walletLabel: string;
  networkLabel: string;
  changes: ReviewChangeItem[];
  acknowledged: boolean;
  onAcknowledge: () => void;
  /** Um evento mudou os valores depois da cotação. */
  stale?: boolean;
  expired?: boolean;
  expiresInMs?: number | null;
  /** Esgotado / estoque insuficiente: só voltando ao carrinho. */
  blocked?: boolean;
  canConfirm: boolean;
  blockReason: string | null;
  submitting?: boolean;
  /** Fase do envio: `verifying` após timeout; `failed` com retentativas esgotadas. */
  submission?: 'idle' | 'sending' | 'verifying' | 'failed';
  onRetrySubmission?: () => void;
  /** Aviso da última tentativa (texto). */
  notice?: string | null;
  onConfirm: () => void;
  onRefresh: () => void;
  onBackToCart: () => void;
}

const CHANGE_ICONS = { up: ArrowUp, down: ArrowDown, blocked: AlertCircle, info: Info } as const;

const Amount = EthAmount;

function Row({
  label,
  children,
  strong = false,
}: {
  label: string;
  children: ReactNode;
  strong?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex items-baseline justify-between gap-4',
        strong && 'border-t border-border pt-3',
      )}
    >
      <dt className={strong ? 'text-body-lg font-bold' : 'text-body text-muted-foreground'}>
        {label}
      </dt>
      <dd className={strong ? 'text-body-lg font-bold text-accent-foreground' : 'text-body'}>
        {children}
      </dd>
    </div>
  );
}

function Changes({
  changes,
  acknowledged,
  onAcknowledge,
  blocked,
  disabled,
}: {
  changes: ReviewChangeItem[];
  acknowledged: boolean;
  onAcknowledge: () => void;
  blocked: boolean;
  disabled: boolean;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        'grid gap-3 rounded-lg border p-4',
        blocked ? 'border-destructive bg-destructive/10' : 'border-amber/60 bg-secondary',
      )}
    >
      <h3 id={titleId} className="text-body font-bold">
        {blocked ? 'Itens indisponíveis' : 'Os valores mudaram desde que você viu'}
      </h3>
      <ul className="grid gap-2" aria-label="Mudanças nos valores">
        {changes.map((change) => {
          const Icon = CHANGE_ICONS[change.tone];
          return (
            <li key={change.id} className="flex items-start gap-2 text-body">
              <Icon
                aria-hidden="true"
                className={cn(
                  'mt-0.5 size-4 shrink-0',
                  change.tone === 'blocked' ? 'text-destructive-text' : 'text-amber',
                )}
              />
              <span>
                {change.text}
                {change.before && change.after && (
                  <span className="block tabular-nums text-muted-foreground">
                    <span aria-hidden="true">
                      {change.before} →{' '}
                      <span className="font-bold text-foreground">{change.after}</span>
                    </span>
                    <span className="sr-only">
                      De {speakNumbers(change.before)} para {speakNumbers(change.after)}
                    </span>
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {!blocked &&
        (acknowledged ? (
          <p className="flex items-center gap-2 text-caption text-success">
            <CheckCircle2 aria-hidden="true" className="size-4" />
            Novos valores aceitos.
          </p>
        ) : (
          <Button type="button" variant="outline" onClick={onAcknowledge} disabled={disabled}>
            Aceitar novos valores
          </Button>
        ))}
    </section>
  );
}

function Body({
  quote,
  loading = false,
  walletLabel,
  networkLabel,
  changes,
  acknowledged,
  onAcknowledge,
  stale = false,
  expired = false,
  expiresInMs = null,
  blocked = false,
  canConfirm,
  blockReason,
  submitting = false,
  submission = 'idle',
  onRetrySubmission,
  notice,
  onConfirm,
  onRefresh,
  onBackToCart,
  onBack,
}: Omit<OrderReviewDialogProps, 'open' | 'onOpenChange' | 'variant'> & { onBack: () => void }) {
  const reasonId = useId();
  const outdated = stale || expired;
  return (
    <div className="grid gap-5">
      {notice && (
        <p className="flex items-start gap-2 rounded-md border border-amber/60 bg-secondary px-3 py-2 text-body">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber" />
          {notice}
        </p>
      )}

      {changes.length > 0 && (
        <Changes
          changes={changes}
          acknowledged={acknowledged}
          onAcknowledge={onAcknowledge}
          blocked={blocked}
          disabled={submitting || loading}
        />
      )}

      {outdated && !blocked && (
        <div className="grid gap-3 rounded-lg border border-amber/60 bg-secondary p-4">
          <p className="flex items-start gap-2 text-body">
            <RefreshCw aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber" />
            {expired
              ? 'A cotação expirou. Atualize os valores.'
              : 'Os valores mudaram. Atualize a revisão.'}
          </p>
          <Button type="button" onClick={onRefresh} loading={loading}>
            Atualizar valores
          </Button>
        </div>
      )}

      {!quote ? (
        <div aria-busy="true" className="grid gap-3">
          <span className="sr-only">Calculando os valores do pedido…</span>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-5 w-full" />
          ))}
        </div>
      ) : (
        <div aria-busy={loading || undefined} className={cn('grid gap-5', loading && 'opacity-60')}>
          <ul aria-label="Itens do pedido" className="grid gap-2">
            {quote.items.map((item) => (
              <li
                key={`${item.nftId}:${item.editionId}`}
                className="flex items-baseline justify-between gap-4 text-body"
              >
                <span className="min-w-0">
                  <span className="font-bold">{item.name}</span>{' '}
                  <span className="text-muted-foreground">
                    · Edição {item.editionLabel} (x {item.quantity})
                  </span>
                </span>
                <Amount value={item.lineTotal} />
              </li>
            ))}
          </ul>
          <dl className="grid gap-3">
            <Row label="Carteira">{walletLabel}</Row>
            <Row label="Rede">{networkLabel}</Row>
            {quote.coupon && (
              <Row label="Cupom">
                {quote.coupon.code}
                {quote.coupon.status !== 'applied' && (
                  <span className="text-destructive-text">
                    {' '}
                    ({quote.coupon.status === 'expired' ? 'expirado' : 'inválido'})
                  </span>
                )}
              </Row>
            )}
            <Row label="Subtotal">
              <Amount value={quote.subtotal} />
            </Row>
            <Row label="Desconto">
              <Amount value={quote.discount} negative />
            </Row>
            <Row label="Taxa de rede">
              <Amount value={quote.networkFee} />
            </Row>
            <Row label="Total" strong>
              <Amount value={quote.total} />
            </Row>
          </dl>
          {expiresInMs !== null && (
            // Contagem visual: o anúncio sai só quando expira (pela facade).
            <p
              aria-live="off"
              className="flex items-center gap-2 text-caption text-muted-foreground"
            >
              <Clock aria-hidden="true" className="size-4" />
              {expired ? 'Cotação expirada' : `Cotação válida por ${formatCountdown(expiresInMs)}`}
            </p>
          )}
        </div>
      )}

      <div className="grid gap-2">
        {blocked ? (
          <Button type="button" size="lg" onClick={onBackToCart}>
            Voltar ao carrinho
          </Button>
        ) : submission === 'failed' && !submitting ? (
          // Envio sem resposta: reenvia a mesma tentativa (nunca outra compra).
          <Button type="button" size="lg" onClick={onRetrySubmission}>
            Tentar novamente
          </Button>
        ) : (
          <Button
            type="button"
            size="lg"
            onClick={onConfirm}
            loading={submitting}
            disabled={!canConfirm}
            aria-describedby={blockReason && !submitting ? reasonId : undefined}
          >
            Confirmar compra
          </Button>
        )}
        {submitting && submission === 'verifying' && (
          <p role="status" className="text-center text-caption text-muted-foreground">
            Verificando seu pedido…
          </p>
        )}
        {blockReason && !submitting && !blocked && submission !== 'failed' && (
          <p id={reasonId} className="text-center text-caption text-muted-foreground">
            {blockReason}
          </p>
        )}
        {blocked && blockReason && (
          <p className="text-center text-caption text-destructive-text">{blockReason}</p>
        )}
        <Button type="button" variant="ghost" onClick={onBack} disabled={submitting}>
          Voltar
        </Button>
      </div>
    </div>
  );
}

/**
 * Revisão do pedido antes da compra: itens, carteira e rede, valores da
 * cotação nova, mudanças a aceitar e o motivo (em texto) de qualquer bloqueio.
 * Dialog no desktop, gaveta inferior no mobile; foco preso nos dois.
 */
export function OrderReviewDialog({
  open,
  onOpenChange,
  variant = 'dialog',
  ...props
}: OrderReviewDialogProps) {
  const change = (next: boolean) => {
    // Durante o envio, a revisão não fecha.
    if (!next && props.submitting) return;
    onOpenChange(next);
  };
  // Aberta por estado (sem `DialogTrigger`): o foco volta para quem abriu.
  const focusReturn = useReturnFocus();
  const body = <Body {...props} onBack={() => change(false)} />;
  const description = 'Confira os valores antes de confirmar a compra.';

  if (variant === 'drawer') {
    return (
      <Drawer open={open} onOpenChange={change} shouldScaleBackground={false}>
        <DrawerContent className="max-h-[92dvh]" {...focusReturn}>
          <DrawerHeader className="text-left">
            <DrawerTitle>Revisar pedido</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {body}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto" {...focusReturn}>
        <DialogHeader>
          <DialogTitle>Revisar pedido</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}
