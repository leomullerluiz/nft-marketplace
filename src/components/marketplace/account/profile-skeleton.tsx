import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

/** Avatar + 5 campos em 2 colunas + botão, nas mesmas dimensões. */
export function ProfileSkeleton() {
  return (
    <SkeletonGroup label="Carregando perfil…" className="grid gap-6">
      <div className="flex items-center gap-4">
        <Skeleton className="size-20 rounded-full" />
        <div className="grid gap-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="grid gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-10 w-24" />
    </SkeletonGroup>
  );
}
