import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

/** 3 linhas + resumo, com as alturas da tela carregada. */
export function CartSkeleton() {
  return (
    <SkeletonGroup
      label="Carregando carrinho…"
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22.5rem]"
    >
      <div className="grid content-start gap-4">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex items-center gap-3 rounded-lg border border-border p-3">
            <Skeleton className="size-16 rounded-md" />
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
            </div>
            <Skeleton className="h-10 w-32" />
          </div>
        ))}
      </div>
      <div className="grid content-start gap-3 rounded-lg border border-border p-6">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-10 w-full" />
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-5 w-full" />
        ))}
        <Skeleton className="h-12 w-full" />
      </div>
    </SkeletonGroup>
  );
}
