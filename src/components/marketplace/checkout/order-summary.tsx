import { Link } from '@tanstack/react-router';
import { ChevronUp } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { NETWORK_LABELS, type Quote } from '@/contracts';
import { formatEth, formatEthFull, isEthTruncated, isZero, type EthString } from '@/lib/eth';
import { cn } from '@/lib/utils';
import { PromoCodeInput, type PromoCodeInputProps } from './promo-code-input';

export interface OrderSummaryProps {
  /** Valores exibidos exatamente como a cotação devolveu (o cliente não soma). */
  quote: Quote | undefined;
  /** Primeira cotação ainda chegando. */
  loading?: boolean;
  /** Valores em tela são de uma cotação anterior (`aria-busy` + shimmer nos números). */
  refreshing?: boolean;
  promo: PromoCodeInputProps;
  ctaLabel?: string;
  /** Destino do CTA como link (ex.: `/checkout/pagamento`). */
  ctaTo?: '/checkout/pagamento';
  /** CTA como botão (ex.: "Revisar pedido" no pagamento). */
  onCta?: () => void;
  ctaLoading?: boolean;
  /** Título da seção no desktop (padrão "Resumo da carteira"). */
  title?: string;
  /** Conteúdo logo após o título (ex.: itens no pagamento). */
  children?: ReactNode;
  /** Conteúdo antes do CTA (ex.: "Carteira e rede"). */
  beforeCta?: ReactNode;
  /** CTA desabilitado com motivo (texto visível, ligado ao botão). */
  blockedReason?: string | null;
  /** `mobile`: barra fixa no rodapé, colapsável (total + CTA; expande detalhes e cupom). */
  variant?: 'desktop' | 'mobile';
  footer?: ReactNode;
  className?: string;
}

function Amount({ value, negative = false }: { value: EthString; negative?: boolean }) {
  return (
    <span title={isEthTruncated(value) ? formatEthFull(value) : undefined} className="tabular-nums">
      {negative && !isZero(value) ? '− ' : ''}
      {formatEth(value)}
    </span>
  );
}

function Row({
  label,
  hint,
  children,
  strong = false,
}: {
  label: string;
  hint?: string;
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
      <dt className={cn(strong ? 'text-body-lg font-bold' : 'text-body text-muted-foreground')}>
        {label}
        {hint && <span className="block text-tiny font-normal text-muted-foreground">{hint}</span>}
      </dt>
      <dd className={cn(strong ? 'text-body-lg font-bold text-accent-foreground' : 'text-body')}>
        {children}
      </dd>
    </div>
  );
}

function Values({
  quote,
  loading,
  refreshing,
}: Pick<OrderSummaryProps, 'quote' | 'loading' | 'refreshing'>) {
  if (!quote || loading) {
    return (
      <div aria-busy="true" className="grid gap-3">
        <span className="sr-only">Calculando valores…</span>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex justify-between">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <dl
      aria-busy={refreshing || undefined}
      className={cn('grid gap-3', refreshing && '[&_dd]:skeleton [&_dd]:rounded-sm')}
    >
      <Row label="Subtotal">
        <Amount value={quote.subtotal} />
      </Row>
      <Row
        label="Desconto do lançamento"
        hint={quote.coupon?.status === 'applied' ? quote.coupon.code : undefined}
      >
        <Amount value={quote.discount} negative />
      </Row>
      <Row label="Taxa de rede" hint={`Taxa estimada · ${NETWORK_LABELS[quote.network]}`}>
        <Amount value={quote.networkFee} />
      </Row>
      <Row label="Total" strong>
        <Amount value={quote.total} />
      </Row>
    </dl>
  );
}

function Cta({
  label,
  to,
  onClick,
  loading,
  blockedReason,
  reasonId,
}: {
  label: string;
  to: OrderSummaryProps['ctaTo'];
  onClick?: () => void;
  loading?: boolean;
  blockedReason?: string | null;
  reasonId: string;
}) {
  if (blockedReason) {
    return (
      <div className="grid gap-2">
        <Button size="lg" className="w-full" disabled aria-describedby={reasonId}>
          {label}
        </Button>
        <p id={reasonId} className="text-caption text-destructive-text">
          {blockedReason}
        </p>
      </div>
    );
  }
  if (onClick || !to) {
    return (
      <Button type="button" size="lg" className="w-full" onClick={onClick} loading={loading}>
        {label}
      </Button>
    );
  }
  return (
    <Button asChild size="lg" className="w-full">
      <Link to={to}>{label}</Link>
    </Button>
  );
}

/** "Resumo da carteira": cupom, subtotal, desconto, taxa de rede, total e CTA. */
export function OrderSummary({
  quote,
  loading = false,
  refreshing = false,
  promo,
  ctaLabel = 'Conectar e finalizar',
  ctaTo,
  onCta,
  ctaLoading,
  title = 'Resumo da carteira',
  children,
  beforeCta,
  blockedReason,
  variant = 'desktop',
  footer,
  className,
}: OrderSummaryProps) {
  const reasonId = useId();
  const detailsId = useId();
  const [expanded, setExpanded] = useState(false);

  if (variant === 'mobile') {
    return (
      <section
        aria-label="Resumo do pedido"
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border-t border-border bg-card/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(0,0,0,0.4)] backdrop-blur',
          className,
        )}
      >
        <div className="mx-auto grid max-w-md gap-3">
          <Button
            type="button"
            variant="ghost"
            className="h-auto justify-between px-0 hover:bg-transparent"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded((value) => !value)}
          >
            <span className="text-body">
              {expanded ? 'Ocultar detalhes' : 'Ver detalhes e cupom'}
            </span>
            <span className="flex items-center gap-2 text-body-lg font-bold text-accent-foreground">
              <span className="sr-only">Total: </span>
              {quote ? <Amount value={quote.total} /> : <Skeleton className="h-6 w-20" />}
              <ChevronUp
                aria-hidden="true"
                className={cn('transition-transform', expanded ? 'rotate-0' : 'rotate-180')}
              />
            </span>
          </Button>
          <div
            id={detailsId}
            hidden={!expanded}
            className={cn('gap-4', expanded ? 'grid' : 'hidden')}
          >
            <PromoCodeInput {...promo} variant="pill" />
            <Values quote={quote} loading={loading} refreshing={refreshing} />
          </div>
          <Cta
            label={ctaLabel}
            to={ctaTo}
            onClick={onCta}
            loading={ctaLoading}
            blockedReason={blockedReason}
            reasonId={reasonId}
          />
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby={`${detailsId}-titulo`}
      className={cn(
        'grid content-start gap-5 rounded-lg border border-border bg-card p-6',
        className,
      )}
    >
      <h2 id={`${detailsId}-titulo`} className="text-title font-bold">
        {title}
      </h2>
      {children}
      <PromoCodeInput {...promo} />
      <Values quote={quote} loading={loading} refreshing={refreshing} />
      {beforeCta}
      <Cta
        label={ctaLabel}
        to={ctaTo}
        onClick={onCta}
        loading={ctaLoading}
        blockedReason={blockedReason}
        reasonId={reasonId}
      />
      {footer}
    </section>
  );
}
