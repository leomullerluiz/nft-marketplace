import { formatEth, formatEthFull, isEthTruncated, type EthString } from '@/lib/eth';
import { cn } from '@/lib/utils';

export interface PriceTagProps {
  value: EthString;
  /** Preço anterior (promoção): aparece riscado. */
  oldValue?: EthString;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZES = { sm: 'text-caption', md: 'text-body', lg: 'text-heading' } as const;

/** Preço em ETH (Text/Accent); promocional com o anterior riscado e anunciado. */
export function PriceTag({ value, oldValue, size = 'md', className }: PriceTagProps) {
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-2 font-bold', SIZES[size], className)}>
      {oldValue && (
        <del className="text-caption font-normal text-muted-foreground">
          <span className="sr-only">Preço anterior: </span>
          {formatEth(oldValue)}
        </del>
      )}
      <span
        className="text-accent-foreground"
        title={isEthTruncated(value) ? formatEthFull(value) : undefined}
      >
        {oldValue && <span className="sr-only">Preço atual: </span>}
        {formatEth(value)}
      </span>
    </p>
  );
}
