import { SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

export interface FiltersSheetProps {
  /** Filtros ativos no botão ("Filtros (3)"). */
  activeCount: number;
  /** Resultados com os filtros atuais ("Ver 12 resultados"). */
  resultCount?: number;
  /** `bottom` no mobile, `right` no tablet. */
  side?: 'bottom' | 'right';
  /** A barra de filtros (aplicada na hora, a cada escolha). */
  children: ReactNode;
  className?: string;
}

function resultsLabel(count: number | undefined): string {
  if (count === undefined) return 'Ver resultados';
  return count === 1 ? 'Ver 1 resultado' : `Ver ${count} resultados`;
}

/**
 * Filtros abaixo de 1280px: botão "Filtros (n)" abre um painel com a mesma
 * barra lateral. Foco preso no painel e devolvido ao botão ao fechar.
 */
export function FiltersSheet({
  activeCount,
  resultCount,
  side = 'right',
  children,
  className,
}: FiltersSheetProps) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" className={cn('gap-2', className)}>
          <SlidersHorizontal aria-hidden="true" />
          {activeCount > 0 ? `Filtros (${activeCount})` : 'Filtros'}
        </Button>
      </SheetTrigger>
      <SheetContent
        side={side}
        className={cn(
          'flex flex-col gap-0 p-0',
          side === 'bottom' ? 'max-h-[85dvh] rounded-t-xl' : 'w-full max-w-sm',
        )}
      >
        <SheetHeader className="border-b border-border p-6 pb-4 text-left">
          <SheetTitle>Filtros</SheetTitle>
          <SheetDescription>Os resultados mudam a cada escolha.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-6">{children}</div>
        <SheetFooter className="border-t border-border p-4">
          <SheetClose asChild>
            <Button className="w-full" size="lg">
              {resultsLabel(resultCount)}
            </Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
