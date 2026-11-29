import { useId } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Edition, EditionId } from '@/contracts';
import { cn } from '@/lib/utils';

interface EditionSelectorProps {
  editions: readonly Edition[];
  value: EditionId | undefined;
  onChange: (id: EditionId) => void;
  className?: string;
}

/**
 * Edições (1/1, 1/10, 1/50, ABERTA). Esgotadas: desabilitadas, com "Esgotada"
 * no texto e puladas pelas setas. Uma esgotada vinda da URL continua marcada.
 */
export function EditionSelector({ editions, value, onChange, className }: EditionSelectorProps) {
  const labelId = useId();
  return (
    <div className={cn('grid gap-3', className)}>
      <p id={labelId} className="text-body font-bold">
        Edição
      </p>
      <ToggleGroup
        type="single"
        variant="outline"
        aria-labelledby={labelId}
        value={value ?? ''}
        onValueChange={(next) => {
          if (next) onChange(next as EditionId);
        }}
      >
        {editions.map((edition) => (
          <ToggleGroupItem
            key={edition.id}
            value={edition.id}
            soldOut={edition.available === 0}
            className="min-w-16"
          >
            {edition.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
