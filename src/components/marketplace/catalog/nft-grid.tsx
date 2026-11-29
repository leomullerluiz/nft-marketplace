import type { ReactNode } from 'react';
import { SkeletonGroup } from '@/components/ui/skeleton';
import type { NftSummary } from '@/contracts';
import { cn } from '@/lib/utils';
import { EmptyState, ErrorState } from '../shared/states';
import { NftCardSkeleton } from './nft-card';

export type NftGridView = 'loading' | 'empty' | 'error' | 'success';

export interface NftGridProps {
  items: NftSummary[];
  view: NftGridView;
  /** Troca de filtro com dados anteriores em tela: opacidade + `aria-busy`, sem skeleton. */
  isRefreshing?: boolean;
  renderItem: (nft: NftSummary) => ReactNode;
  /** Nome da lista para leitores de tela. */
  label?: string;
  skeletonCount?: number;
  /** Mobile: 2ª coluna deslocada para baixo (só visual; a ordem do DOM não muda). */
  masonry?: boolean;
  empty?: { title: string; description?: string; action?: { label: string; onClick: () => void } };
  error?: { message: string; onRetry: () => void };
  className?: string;
}

const gridClasses = 'grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-3 xl:gap-8';
const masonryClasses = 'max-md:pb-8 max-md:[&>li:nth-child(even)]:translate-y-8';

/** Grade de NFTs com carregando, vazio, erro e atualizando. */
export function NftGrid({
  items,
  view,
  isRefreshing = false,
  renderItem,
  label = 'NFTs',
  skeletonCount = 9,
  masonry = false,
  empty = { title: 'Nenhum NFT encontrado' },
  error,
  className,
}: NftGridProps) {
  if (view === 'loading') {
    return (
      <SkeletonGroup label="Carregando NFTs…" className={className}>
        <ul className={cn(gridClasses, masonry && masonryClasses)} aria-hidden="true">
          {Array.from({ length: skeletonCount }, (_, index) => (
            <li key={index}>
              <NftCardSkeleton />
            </li>
          ))}
        </ul>
      </SkeletonGroup>
    );
  }

  if (view === 'error') {
    return (
      <ErrorState
        className={className}
        title="Não foi possível carregar os NFTs"
        description={error?.message}
        onRetry={error?.onRetry}
      />
    );
  }

  if (view === 'empty') return <EmptyState className={className} {...empty} />;

  return (
    <div className={cn('relative', className)} aria-busy={isRefreshing || undefined}>
      {isRefreshing && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -top-3 h-0.5 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full w-1/3 animate-pulse bg-primary motion-reduce:animate-none" />
        </div>
      )}
      <ul
        aria-label={label}
        className={cn(
          gridClasses,
          masonry && masonryClasses,
          'transition-opacity',
          isRefreshing && 'opacity-60',
        )}
      >
        {items.map((nft) => (
          <li key={nft.id}>{renderItem(nft)}</li>
        ))}
      </ul>
    </div>
  );
}
