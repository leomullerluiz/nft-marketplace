import { Link } from '@tanstack/react-router';
import { Expand, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { NETWORK_LABELS, type NftSummary } from '@/contracts';
import { cn } from '@/lib/utils';
import { FavoriteButton } from './favorite-button';
import { PriceTag } from './price-tag';

export type NftCardVariant = 'default' | 'mobile' | 'compact';

export interface NftCardProps {
  nft: NftSummary;
  /** `default` (desktop), `mobile` (coração no canto), `compact` (carrosséis). */
  variant?: NftCardVariant;
  isFavorite?: boolean;
  /** Sem callback, o botão de favoritar não aparece. */
  onFavorite?: (nft: NftSummary) => void;
  /** Favoritar em andamento (`aria-busy`). */
  favoritePending?: boolean;
  onAddToCart?: (nft: NftSummary) => void;
  headingLevel?: 'h2' | 'h3';
  className?: string;
}

const actionClasses =
  'relative z-10 size-9 rounded-full border border-border bg-card/90 text-foreground backdrop-blur hover:bg-primary hover:text-primary-foreground';

/**
 * Card do catálogo. O nome é o link para o detalhe (área clicável estendida ao
 * card); as ações (carrinho, favoritar, ampliar) aparecem no hover e também
 * no foco por teclado (`focus-within`), e ficam sempre visíveis em telas sem hover.
 */
export function NftCard({
  nft,
  variant = 'default',
  isFavorite = false,
  onFavorite,
  favoritePending = false,
  onAddToCart,
  headingLevel: Heading = 'h3',
  className,
}: NftCardProps) {
  const [zoomed, setZoomed] = useState(false);
  const compact = variant === 'compact';
  const mobile = variant === 'mobile';

  const favoriteButton = onFavorite && (
    <FavoriteButton
      nftName={nft.name}
      pressed={isFavorite}
      pending={favoritePending}
      onToggle={() => onFavorite(nft)}
      className="size-9"
    />
  );

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col gap-3 rounded-lg border border-border bg-card p-3 transition-colors focus-within:border-primary hover:border-primary/60',
        compact && 'gap-2 p-2',
        className,
      )}
    >
      <div className="relative aspect-square overflow-hidden rounded-md bg-secondary">
        <img
          src={nft.image.src}
          srcSet={nft.image.srcSet}
          alt={nft.image.alt}
          width={nft.image.width}
          height={nft.image.height}
          loading="lazy"
          decoding="async"
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        {nft.badge && (
          <Badge variant="rare" className="absolute left-2 top-2">
            {nft.badge}
          </Badge>
        )}
        {(mobile || compact) && favoriteButton && (
          <div className="absolute right-2 top-2 z-10">{favoriteButton}</div>
        )}
        {!mobile && !compact && (
          <div className="absolute inset-x-0 bottom-3 z-10 flex justify-center gap-2 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            {onAddToCart && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={actionClasses}
                aria-label={`Adicionar ${nft.name} ao carrinho`}
                onClick={() => onAddToCart(nft)}
              >
                <ShoppingBag />
              </Button>
            )}
            {favoriteButton}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={actionClasses}
              aria-label={`Ampliar ${nft.name}`}
              onClick={() => setZoomed(true)}
            >
              <Expand />
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1">
        <Heading
          className={cn(
            'font-bold',
            compact
              ? 'truncate text-caption'
              : mobile
                ? 'line-clamp-2 text-body'
                : 'truncate text-body-lg',
          )}
        >
          <Link
            to="/nft/$nftId"
            params={{ nftId: nft.id }}
            className="rounded-sm after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none"
          >
            {nft.name}
          </Link>
        </Heading>
        {!compact && (
          <p className="truncate text-caption text-muted-foreground">
            {nft.collection.name} · {NETWORK_LABELS[nft.network]}
          </p>
        )}
        <PriceTag
          value={nft.price}
          oldValue={nft.oldPrice}
          size={compact ? 'sm' : 'md'}
          className="mt-auto"
        />
      </div>

      {!mobile && !compact && (
        <Dialog open={zoomed} onOpenChange={setZoomed}>
          <DialogContent className="max-w-2xl">
            <DialogTitle>{nft.name}</DialogTitle>
            <DialogDescription>
              {nft.collection.name} · {NETWORK_LABELS[nft.network]}
            </DialogDescription>
            <img
              src={nft.image.src}
              alt={nft.image.alt}
              width={nft.image.width}
              height={nft.image.height}
              className="aspect-square w-full rounded-md object-cover"
            />
            <Button asChild>
              <Link to="/nft/$nftId" params={{ nftId: nft.id }}>
                Ver detalhes
              </Link>
            </Button>
          </DialogContent>
        </Dialog>
      )}
    </article>
  );
}

/** Mesmas dimensões do card (sem CLS ao carregar). */
export function NftCardSkeleton({ variant = 'default' }: { variant?: NftCardVariant }) {
  const compact = variant === 'compact';
  return (
    <div
      className={cn(
        'flex h-full flex-col gap-3 rounded-lg border border-border bg-card p-3',
        compact && 'gap-2 p-2',
      )}
    >
      <Skeleton className="aspect-square w-full rounded-md" />
      <div className="flex flex-col gap-1">
        <Skeleton className={cn('w-3/4', compact ? 'h-[1.125rem]' : 'h-6')} />
        {!compact && <Skeleton className="h-[1.125rem] w-1/2" />}
        <Skeleton className={cn('w-1/3', compact ? 'h-[1.125rem]' : 'h-[1.375rem]')} />
      </div>
    </div>
  );
}
