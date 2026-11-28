import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Primeiro elemento focável: pula a navegação e vai para o conteúdo. */
export function SkipLink({ targetId = 'conteudo' }: { targetId?: string }) {
  return (
    <a
      href={`#${targetId}`}
      className="sr-only z-[100] rounded-md bg-primary px-4 py-2 font-bold text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
    >
      Pular para o conteúdo
    </a>
  );
}

/** Marca KURIO (wordmark tipográfico do Figma). */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('text-title font-bold tracking-[0.3em] text-foreground', className)}>
      KURIO
    </span>
  );
}

/** Container de página: 1200px úteis + padding por breakpoint (SPEC-02). */
export function PageContainer({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div className={cn('container py-6 md:py-10', className)} {...props}>
      {children}
    </div>
  );
}
