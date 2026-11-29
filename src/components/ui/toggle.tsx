import * as React from 'react';
import * as TogglePrimitive from '@radix-ui/react-toggle';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const toggleVariants = cva(
  'inline-flex items-center justify-center rounded-md text-body font-medium ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-transparent data-[state=on]:bg-accent data-[state=on]:text-accent-foreground',
        // Ativo: contorno Primary de 2px sem deslocar o layout (Edição 1/50 no Figma).
        outline:
          'border border-input-strong bg-transparent text-foreground data-[state=on]:border-primary data-[state=on]:font-bold data-[state=on]:text-accent-foreground data-[state=on]:shadow-[inset_0_0_0_1px_hsl(var(--primary))]',
      },
      size: {
        default: 'min-h-10 px-3 max-md:min-h-11',
        sm: 'min-h-8 px-2.5 text-caption',
        lg: 'min-h-12 px-5',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

const Toggle = React.forwardRef<
  React.ElementRef<typeof TogglePrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>
>(({ className, variant, size, ...props }, ref) => (
  <TogglePrimitive.Root
    ref={ref}
    className={cn(toggleVariants({ variant, size, className }))}
    {...props}
  />
));

Toggle.displayName = TogglePrimitive.Root.displayName;

export { Toggle, toggleVariants };
