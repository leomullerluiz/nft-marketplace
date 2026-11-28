import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Bloco de carregamento com shimmer (classe `.skeleton` em index.css).
 * Passe as dimensões reais do conteúdo via `className` para evitar CLS.
 * É decorativo: o anúncio de carregamento fica no `SkeletonGroup`.
 */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn('skeleton', className)} {...props} />;
}

interface SkeletonGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Texto para leitores de tela enquanto carrega. */
  label?: string;
}

/** Container de uma área em carregamento: `aria-busy` + texto "Carregando…". */
function SkeletonGroup({ label = 'Carregando…', children, ...props }: SkeletonGroupProps) {
  return (
    <div aria-busy="true" {...props}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export { Skeleton, SkeletonGroup };
