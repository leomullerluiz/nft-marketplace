import { AlertTriangle, SearchX } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface StateProps {
  title: string;
  description?: string;
  /** Ação principal (ex.: "Limpar filtros"). */
  action?: { label: string; onClick: () => void };
  icon?: ReactNode;
  className?: string;
}

function StateBox({
  title,
  description,
  action,
  icon,
  className,
  role,
}: StateProps & { role?: 'alert' | 'status' }) {
  return (
    <div
      role={role}
      className={cn(
        'flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-12 text-center',
        className,
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-accent-foreground">
        {icon}
      </span>
      <p className="text-body-lg text-foreground">{title}</p>
      {description && <p className="max-w-prose text-body text-muted-foreground">{description}</p>}
      {action && (
        <Button variant="outline" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}

/** Lista sem resultados, com texto auxiliar e ação. */
export function EmptyState(props: StateProps) {
  return <StateBox role="status" icon={<SearchX aria-hidden="true" />} {...props} />;
}

/** Falha ao carregar uma área (o resto da tela continua utilizável). */
export function ErrorState({
  onRetry,
  ...props
}: Omit<StateProps, 'action'> & { onRetry?: () => void }) {
  return (
    <StateBox
      role="alert"
      icon={<AlertTriangle aria-hidden="true" />}
      action={onRetry ? { label: 'Tentar novamente', onClick: onRetry } : undefined}
      {...props}
    />
  );
}
