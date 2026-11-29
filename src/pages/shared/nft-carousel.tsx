import { useEffect, useId, useState } from 'react';
import { NftCard, NftCardSkeleton } from '@/components/marketplace/catalog';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from '@/components/ui/carousel';
import type { NftSummary } from '@/contracts';
import { cn } from '@/lib/utils';

interface NftCarouselProps {
  title: string;
  /** Complemento só para leitores de tela (ex.: nome da coleção). */
  srTitleSuffix?: string;
  items: NftSummary[];
  isLoading: boolean;
  isFavorite?: (nftId: string) => boolean;
  pendingIds?: ReadonlySet<string>;
  onFavorite?: (nft: NftSummary) => void;
}

/** Carrossel de NFTs ("Mais desta coleção", "Colecionadores também viram") com setas e indicadores. */
export function NftCarousel({
  title,
  srTitleSuffix,
  items,
  isLoading,
  isFavorite,
  pendingIds,
  onFavorite,
}: NftCarouselProps) {
  const titleId = useId();
  const [api, setApi] = useState<CarouselApi>();
  const [snaps, setSnaps] = useState<number[]>([]);
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    if (!api) return;
    const update = () => {
      setSnaps(api.scrollSnapList());
      setSelected(api.selectedScrollSnap());
    };
    update();
    api.on('select', update);
    api.on('reInit', update);
    return () => {
      api.off('select', update);
      api.off('reInit', update);
    };
  }, [api]);

  if (!isLoading && items.length === 0) return null;

  return (
    // O carrossel (região nomeada pelo título) é o marco; o contêiner não repete o nome.
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
      <h2 id={titleId} className="text-heading">
        {title}
        {srTitleSuffix && <span className="sr-only">: {srTitleSuffix}</span>}
      </h2>
      {isLoading ? (
        <div aria-hidden="true" className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => (
            <NftCardSkeleton key={index} variant="compact" />
          ))}
        </div>
      ) : (
        <Carousel setApi={setApi} opts={{ align: 'start' }} aria-labelledby={titleId}>
          <CarouselContent>
            {items.map((nft, index) => (
              <CarouselItem
                key={nft.id}
                aria-label={`${index + 1} de ${items.length}`}
                className="basis-1/2 sm:basis-1/3 lg:basis-1/5"
              >
                <NftCard
                  nft={nft}
                  variant="compact"
                  isFavorite={isFavorite?.(nft.id)}
                  favoritePending={pendingIds?.has(nft.id)}
                  onFavorite={onFavorite}
                />
              </CarouselItem>
            ))}
          </CarouselContent>
          {snaps.length > 1 && (
            <div className="mt-4 flex items-center justify-center gap-3">
              <CarouselPrevious className="static translate-y-0" />
              <div className="flex items-center gap-1 max-md:gap-0">
                {snaps.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    aria-label={`Ir para o grupo ${index + 1} de ${snaps.length}`}
                    aria-current={index === selected ? 'true' : undefined}
                    onClick={() => api?.scrollTo(index)}
                    className="flex size-6 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:size-11"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'block h-2 rounded-full',
                        index === selected ? 'w-6 bg-primary' : 'w-2 bg-muted-foreground/60',
                      )}
                    />
                  </button>
                ))}
              </div>
              <CarouselNext className="static translate-y-0" />
            </div>
          )}
        </Carousel>
      )}
    </div>
  );
}
