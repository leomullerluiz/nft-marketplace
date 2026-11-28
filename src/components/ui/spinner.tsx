import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SpinnerProps {
  className?: string;
  /** Com label, o spinner vira `role="status"` e é anunciado; sem label, é decorativo. */
  label?: string;
}

/** Indicador de carregamento. Com movimento reduzido, fica estático. */
function Spinner({ className, label }: SpinnerProps) {
  const icon = <Loader2 aria-hidden="true" className={cn('size-4 animate-spin', className)} />;
  if (!label) return icon;
  return (
    <span role="status" className="inline-flex items-center">
      {icon}
      <span className="sr-only">{label}</span>
    </span>
  );
}

export { Spinner };
