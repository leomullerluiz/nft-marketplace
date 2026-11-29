import * as React from 'react';
import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group';
import { type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';
import { toggleVariants } from '@/components/ui/toggle';

const ToggleGroupContext = React.createContext<VariantProps<typeof toggleVariants>>({
  size: 'default',
  variant: 'default',
});

const ToggleGroup = React.forwardRef<
  React.ElementRef<typeof ToggleGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Root> &
    VariantProps<typeof toggleVariants>
>(({ className, variant, size, children, ...props }, ref) => (
  <ToggleGroupPrimitive.Root
    ref={ref}
    className={cn('flex flex-wrap items-center gap-2', className)}
    {...props}
  >
    <ToggleGroupContext.Provider value={{ variant, size }}>{children}</ToggleGroupContext.Provider>
  </ToggleGroupPrimitive.Root>
));

ToggleGroup.displayName = ToggleGroupPrimitive.Root.displayName;

export interface ToggleGroupItemProps
  extends
    React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Item>,
    VariantProps<typeof toggleVariants> {
  /**
   * Opção esgotada: desabilitada, riscada e com o texto "Esgotada" visível,
   * para o estado não depender só de cor. A navegação por setas a pula.
   */
  soldOut?: boolean;
  soldOutLabel?: string;
}

const ToggleGroupItem = React.forwardRef<
  React.ElementRef<typeof ToggleGroupPrimitive.Item>,
  ToggleGroupItemProps
>(
  (
    {
      className,
      children,
      variant,
      size,
      soldOut = false,
      soldOutLabel = 'Esgotada',
      disabled,
      ...props
    },
    ref,
  ) => {
    const context = React.useContext(ToggleGroupContext);

    return (
      <ToggleGroupPrimitive.Item
        ref={ref}
        disabled={disabled || soldOut}
        // Texto em duas linhas: o nome acessível precisa do espaço ("1/1 Esgotada").
        aria-label={
          soldOut && typeof children === 'string' ? `${children} ${soldOutLabel}` : undefined
        }
        className={cn(
          toggleVariants({
            variant: context.variant || variant,
            size: context.size || size,
          }),
          soldOut && 'flex-col gap-0 py-1 leading-tight',
          className,
        )}
        {...props}
      >
        {soldOut ? (
          <>
            <span className="line-through">{children}</span>
            <span className="text-tiny font-medium">{soldOutLabel}</span>
          </>
        ) : (
          children
        )}
      </ToggleGroupPrimitive.Item>
    );
  },
);

ToggleGroupItem.displayName = ToggleGroupPrimitive.Item.displayName;

export { ToggleGroup, ToggleGroupItem };
