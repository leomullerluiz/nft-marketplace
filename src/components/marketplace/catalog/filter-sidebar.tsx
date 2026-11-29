import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import type { Facet, Network } from '@/contracts';
import type { EthString } from '@/lib/eth';
import { cn } from '@/lib/utils';
import { FilterGroup } from './filter-group';
import { PriceRangeFilter, type PriceRange } from './price-range-filter';

export interface FilterSidebarFacets {
  collections: Facet[];
  networks: Facet[];
  priceRange: { min: EthString; max: EthString };
}

export interface FilterSidebarProps {
  /** Sem facetas (1ª carga): skeleton com as mesmas dimensões. */
  facets: FilterSidebarFacets | undefined;
  collections: readonly string[];
  networks: readonly Network[];
  price: PriceRange;
  onToggleCollection: (slug: string) => void;
  onToggleNetwork: (network: Network) => void;
  onPriceApply: (min?: EthString, max?: EthString) => void;
  className?: string;
}

/** Coleções (A–Z), faixa de preço e rede; combináveis e refletidos na URL. */
export function FilterSidebar({
  facets,
  collections,
  networks,
  price,
  onToggleCollection,
  onToggleNetwork,
  onPriceApply,
  className,
}: FilterSidebarProps) {
  if (!facets) return <FilterSidebarSkeleton className={className} />;
  return (
    <div className={cn('grid gap-8', className)}>
      <FilterGroup
        title="Coleções"
        options={facets.collections}
        selected={collections}
        onToggle={onToggleCollection}
        sortAlphabetically
      />
      <PriceRangeFilter bounds={facets.priceRange} value={price} onApply={onPriceApply} />
      <FilterGroup
        title="Rede"
        options={facets.networks}
        selected={networks}
        onToggle={(value) => onToggleNetwork(value as Network)}
      />
    </div>
  );
}

export function FilterSidebarSkeleton({ className }: { className?: string }) {
  const group = (rows: number) => (
    <div className="grid gap-3">
      <Skeleton className="h-6 w-28" />
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-6 w-full" />
      ))}
    </div>
  );
  return (
    <SkeletonGroup label="Carregando filtros…" className={cn('grid gap-8', className)}>
      {group(9)}
      {group(4)}
      {group(3)}
    </SkeletonGroup>
  );
}
