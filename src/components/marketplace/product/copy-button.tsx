import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface CopyButtonProps {
  value: string;
  /** Nome acessível ("Copiar endereço do contrato"). */
  label: string;
  /** Texto visível ao lado do ícone (opcional). */
  children?: string;
  className?: string;
}

/** Copia para a área de transferência e confirma ("Copiado") em região de status. */
export function CopyButton({ value, label, children, className }: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed');
    }
  };

  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <Button
        type="button"
        variant={children ? 'outline' : 'ghost'}
        size={children ? 'sm' : 'icon'}
        className={children ? undefined : 'size-8'}
        aria-label={children ? undefined : label}
        onClick={() => void copy()}
      >
        {state === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {children}
      </Button>
      <span role="status" className="text-tiny text-muted-foreground">
        {state === 'copied' ? 'Copiado' : state === 'failed' ? 'Não foi possível copiar' : ''}
      </span>
    </span>
  );
}
