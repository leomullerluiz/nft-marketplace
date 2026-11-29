import { forwardRef, useId } from 'react';
import { inputClasses, type InputProps } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/**
 * Nome ENS com o sufixo `.eth` fixo ao lado (o usuário digita só o nome;
 * o contrato normaliza para minúsculas e completa o sufixo).
 */
export const EnsInput = forwardRef<HTMLInputElement, Omit<InputProps, 'endAdornment'>>(
  ({ className, 'aria-describedby': describedBy, ...props }, ref) => {
    const suffixId = useId();
    return (
      <div className="flex">
        <input
          ref={ref}
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={[describedBy, suffixId].filter(Boolean).join(' ')}
          className={cn(inputClasses, 'rounded-r-none', className)}
          {...props}
        />
        <span
          id={suffixId}
          className="flex items-center rounded-r-md border border-l-0 border-input-strong bg-secondary px-3 text-body text-muted-foreground"
        >
          <span aria-hidden="true">.eth</span>
          <span className="sr-only">O sufixo .eth é adicionado automaticamente.</span>
        </span>
      </div>
    );
  },
);
EnsInput.displayName = 'EnsInput';
