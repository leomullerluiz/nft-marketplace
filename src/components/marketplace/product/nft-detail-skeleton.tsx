import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

/** Mesmas proporções do detalhe: galeria quadrada + painel com linhas. */
export function NftDetailSkeleton() {
  return (
    <SkeletonGroup
      label="Carregando NFT…"
      className="container grid gap-8 py-6 md:grid-cols-2 md:py-10 xl:gap-12"
    >
      <div className="grid gap-4 md:grid-cols-[5rem_minmax(0,1fr)]">
        <div className="order-2 flex gap-3 md:order-none md:flex-col">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="size-16 rounded-md md:size-20" />
          ))}
        </div>
        <Skeleton className="aspect-square w-full rounded-lg" />
      </div>
      <div className="grid content-start gap-6">
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-56" />
        <div className="grid gap-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <div className="flex gap-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-10 w-16 rounded-md" />
          ))}
        </div>
        <Skeleton className="h-10 w-36" />
        <div className="flex gap-3">
          <Skeleton className="h-12 flex-1" />
          <Skeleton className="h-12 flex-1" />
        </div>
      </div>
    </SkeletonGroup>
  );
}
