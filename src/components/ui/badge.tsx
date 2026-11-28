import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary px-2.5 py-0.5 text-caption text-primary-foreground',
        secondary:
          'border-transparent bg-secondary px-2.5 py-0.5 text-caption text-secondary-foreground',
        outline: 'border-input-strong px-2.5 py-0.5 text-caption text-foreground',
        destructive:
          'border-transparent bg-destructive-strong px-2.5 py-0.5 text-caption text-destructive-foreground',
        // Contador do carrinho: círculo compacto, números tabulares.
        counter:
          'h-5 min-w-5 justify-center border-transparent bg-primary px-1.5 text-tiny tabular-nums text-primary-foreground',
        // Selo "RARO" dos cards.
        rare: 'rounded-sm border-transparent bg-amber px-2 py-0.5 text-tiny font-bold uppercase tracking-wider text-primary-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
