import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface FilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

interface ActiveFilterChipsProps {
  chips: FilterChip[];
  onClear: () => void;
  className?: string;
}

/** Filtros ativos removíveis um a um + "Limpar filtros". */
export function ActiveFilterChips({ chips, onClear, className }: ActiveFilterChipsProps) {
  if (chips.length === 0) return null;
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <ul aria-label="Filtros ativos" className="flex flex-wrap gap-2">
        {chips.map((chip) => (
          <li
            key={chip.key}
            className="flex items-center gap-1 rounded-full border border-input-strong py-0.5 pl-3 pr-1 text-caption"
          >
            {chip.label}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-6 rounded-full"
              aria-label={`Remover filtro ${chip.label}`}
              onClick={chip.onRemove}
            >
              <X />
            </Button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="link" size="sm" onClick={onClear}>
        Limpar filtros
      </Button>
    </div>
  );
}
