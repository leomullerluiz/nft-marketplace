import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RatingStarsProps {
  value: number;
  count: number;
  /** Pill "★ 4.8 (19)" do mobile. */
  compact?: boolean;
  className?: string;
}

const formatValue = (value: number) => value.toFixed(1);

/** Nota em estrelas (Amber) + contagem; a nota vai em texto para leitores de tela. */
export function RatingStars({ value, count, compact = false, className }: RatingStarsProps) {
  const label = `Nota ${formatValue(value)} de 5, ${count} ${count === 1 ? 'avaliação' : 'avaliações'} de colecionadores`;
  if (compact) {
    return (
      <p
        className={cn(
          'inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-caption font-medium',
          className,
        )}
      >
        <Star aria-hidden="true" className="size-3.5 fill-amber text-amber" />
        <span aria-hidden="true">
          {formatValue(value)} ({count})
        </span>
        <span className="sr-only">{label}</span>
      </p>
    );
  }
  return (
    <p className={cn('flex flex-wrap items-center gap-2 text-caption', className)}>
      <span aria-hidden="true" className="flex">
        {Array.from({ length: 5 }, (_, index) => (
          <Star
            key={index}
            className={cn(
              'size-4 text-amber',
              index + 0.5 <= value ? 'fill-amber' : 'fill-transparent',
            )}
          />
        ))}
      </span>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="text-muted-foreground">
        {formatValue(value)} · {count} avaliações de colecionadores
      </span>
    </p>
  );
}
