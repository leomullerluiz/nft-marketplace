import { useId } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import type { Facet } from '@/contracts';
import { cn } from '@/lib/utils';

export interface FilterGroupProps {
  title: string;
  options: Facet[];
  selected: readonly string[];
  onToggle: (value: string) => void;
  /** Ordena as opções de A a Z (Coleções). */
  sortAlphabetically?: boolean;
  className?: string;
}

/** Título + opções com contagem ("Música (65)"), multi-seleção por checkbox. */
export function FilterGroup({
  title,
  options,
  selected,
  onToggle,
  sortAlphabetically = false,
  className,
}: FilterGroupProps) {
  const id = useId();
  const sorted = sortAlphabetically
    ? [...options].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
    : options;
  return (
    <fieldset className={cn('grid gap-3', className)}>
      <legend className="mb-3 text-body-lg font-bold">{title}</legend>
      <ul className="grid gap-2">
        {sorted.map((option) => {
          const inputId = `${id}-${option.value}`;
          const checked = selected.includes(option.value);
          return (
            <li key={option.value} className="flex items-center gap-3">
              <Checkbox
                id={inputId}
                checked={checked}
                onCheckedChange={() => onToggle(option.value)}
              />
              <label
                htmlFor={inputId}
                className={cn(
                  'flex min-h-6 flex-1 cursor-pointer items-center justify-between gap-2 text-body text-muted-foreground hover:text-foreground',
                  checked && 'font-medium text-accent-foreground',
                )}
              >
                {option.label} <span className="tabular-nums">({option.count})</span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
