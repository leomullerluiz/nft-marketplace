import * as React from 'react';

import { cn } from '@/lib/utils';

const inputClasses =
  'flex h-10 max-md:h-11 w-full rounded-md border border-input-strong bg-card px-3 py-2 text-base text-foreground ring-offset-background transition-colors file:border-0 file:bg-transparent file:text-body file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive md:text-body';

export interface InputProps extends React.ComponentProps<'input'> {
  /** Conteúdo à direita do campo (ícone ou botão, ex.: mostrar senha). */
  endAdornment?: React.ReactNode;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, endAdornment, ...props }, ref) => {
    const input = (
      <input
        type={type}
        className={cn(inputClasses, endAdornment != null && 'pr-11', className)}
        ref={ref}
        {...props}
      />
    );

    if (endAdornment == null) return input;

    return (
      <div className="relative">
        {input}
        <div className="absolute inset-y-0 right-0 flex items-center pr-2 text-muted-foreground">
          {endAdornment}
        </div>
      </div>
    );
  },
);
Input.displayName = 'Input';

export { Input, inputClasses };
