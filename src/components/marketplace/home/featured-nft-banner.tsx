import { Link } from '@tanstack/react-router';
import { Skeleton } from '@/components/ui/skeleton';
import type { NftSummary } from '@/contracts';
import { cn } from '@/lib/utils';
import { PriceTag } from '../catalog/price-tag';

interface FeaturedNftBannerProps {
  nft: NftSummary | undefined;
  className?: string;
}

/** "NFT em destaque / Oferta limitada" abaixo dos filtros (desktop). */
export function FeaturedNftBanner({ nft, className }: FeaturedNftBannerProps) {
  if (!nft) {
    return (
      <div aria-hidden="true" className={cn('grid gap-3 rounded-lg bg-card p-4', className)}>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="aspect-square w-full rounded-md" />
        <Skeleton className="h-6 w-2/3" />
      </div>
    );
  }
  return (
    <section
      aria-label="NFT em destaque"
      className={cn(
        'relative grid gap-3 overflow-hidden rounded-lg border border-border bg-gradient-to-b from-secondary to-card p-4',
        className,
      )}
    >
      <p className="text-tiny font-bold uppercase tracking-[0.2em] text-accent-foreground">
        NFT em destaque · Oferta limitada
      </p>
      <img
        src={nft.image.src}
        alt={nft.image.alt}
        width={nft.image.width}
        height={nft.image.height}
        loading="lazy"
        className="aspect-square w-full rounded-md object-cover"
      />
      <h2 className="text-body-lg font-bold">
        <Link
          to="/nft/$nftId"
          params={{ nftId: nft.id }}
          className="after:absolute after:inset-0 focus-visible:outline-none"
        >
          {nft.name}
        </Link>
      </h2>
      <PriceTag value={nft.price} oldValue={nft.oldPrice} />
    </section>
  );
}
