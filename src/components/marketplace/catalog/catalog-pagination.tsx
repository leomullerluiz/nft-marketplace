import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { pageItems } from './page-items';

export interface CatalogPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

/**
 * Paginação: números no desktop/tablet; "Anterior · 2 de 7 · Próxima" no mobile.
 * Botões (a página vem da URL; voltar do navegador restaura).
 */
export function CatalogPagination({
  page,
  totalPages,
  onPageChange,
  className,
}: CatalogPaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Paginação do catálogo" className={cn('flex justify-center', className)}>
      <ul className="flex items-center gap-1">
        <li>
          <Button
            variant="ghost"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Página anterior"
            className="gap-1 px-3"
          >
            <ChevronLeft />
            <span aria-hidden="true">Anterior</span>
          </Button>
        </li>
        <li className="px-2 text-body md:hidden" aria-current="page">
          {page} de {totalPages}
        </li>
        {pageItems(page, totalPages).map((item, index) =>
          item === 'gap' ? (
            <li key={`gap-${index}`} aria-hidden="true" className="hidden px-2 md:block">
              …
            </li>
          ) : (
            <li key={item} className="hidden md:block">
              <Button
                variant={item === page ? 'default' : 'ghost'}
                size="icon"
                aria-label={`Página ${item}`}
                aria-current={item === page ? 'page' : undefined}
                onClick={() => item !== page && onPageChange(item)}
              >
                {item}
              </Button>
            </li>
          ),
        )}
        <li>
          <Button
            variant="ghost"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Próxima página"
            className="gap-1 px-3"
          >
            <span aria-hidden="true">Próxima</span>
            <ChevronRight />
          </Button>
        </li>
      </ul>
    </nav>
  );
}
