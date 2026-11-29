import { Minus, Plus } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface QuantityStepperProps {
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  label?: string;
  size?: 'default' | 'sm';
  className?: string;
}

/**
 * − valor +. O campo aceita só dígitos; valor fora da faixa é ajustado ao
 * confirmar (Enter/sair do campo) e o ajuste é anunciado. Setas ↑/↓ alteram.
 */
export function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  disabled = false,
  label = 'Quantidade',
  size = 'default',
  className,
}: QuantityStepperProps) {
  const statusId = useId();
  const [text, setText] = useState(String(value));
  const [message, setMessage] = useState('');
  // Valor mudou por fora (troca de edição, ajuste de estoque): mostra o atual.
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    setSynced(value);
    setText(String(value));
  }

  const upper = Math.max(max, min);
  const change = (next: number) => {
    const clamped = Math.min(Math.max(next, min), upper);
    setText(String(clamped));
    if (clamped !== value) onChange(clamped);
    return clamped;
  };

  const commit = () => {
    const typed = Number.parseInt(text, 10);
    if (Number.isNaN(typed)) {
      setText(String(value));
      return;
    }
    const clamped = change(typed);
    setMessage(
      clamped !== typed
        ? `Quantidade ajustada para ${clamped} (${clamped === upper ? 'máximo' : 'mínimo'} permitido).`
        : '',
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      change(value + 1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      change(value - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    }
  };

  const buttonSize = size === 'sm' ? 'size-8' : 'size-10';
  return (
    <div className={cn('inline-flex items-center gap-1', className)}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className={buttonSize}
        aria-label="Diminuir"
        disabled={disabled || value <= min}
        onClick={() => change(value - 1)}
      >
        <Minus />
      </Button>
      <input
        role="spinbutton"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={upper}
        aria-valuenow={value}
        aria-describedby={statusId}
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        value={text}
        onChange={(event) => setText(event.target.value.replace(/\D/g, '').slice(0, 3))}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className={cn(
          'w-12 rounded-md border border-input-strong bg-card text-center text-body tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
          size === 'sm' ? 'h-8' : 'h-10',
        )}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className={buttonSize}
        aria-label="Aumentar"
        disabled={disabled || value >= upper}
        onClick={() => change(value + 1)}
      >
        <Plus />
      </Button>
      <span id={statusId} role="status" className="sr-only">
        {message}
      </span>
    </div>
  );
}
