import { useId, type ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { UNAVAILABLE_MESSAGE } from '@/content/footer';
import { cn } from '@/lib/utils';

interface UnavailableItemProps {
  children: ReactNode;
  className?: string;
}

/**
 * Item de navegação fora do escopo da entrega: visível, alcançável por
 * teclado, anunciado como indisponível e sem simular sucesso (§3).
 */
export function UnavailableItem({ children, className }: UnavailableItemProps) {
  const descriptionId = useId();
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            role="link"
            aria-disabled="true"
            aria-describedby={descriptionId}
            tabIndex={0}
            className={cn('cursor-not-allowed text-muted-foreground/70', className)}
          >
            {children}
          </span>
        </TooltipTrigger>
        <TooltipContent>{UNAVAILABLE_MESSAGE}</TooltipContent>
      </Tooltip>
      {/* Fora do item: descreve sem entrar no nome acessível. */}
      <span id={descriptionId} className="sr-only">
        {UNAVAILABLE_MESSAGE}
      </span>
    </TooltipProvider>
  );
}
