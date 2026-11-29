import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { compare, formatEth, parseEthInput, type EthString } from '@/lib/eth';

export interface PriceRange {
  min?: EthString;
  max?: EthString;
}

export interface PriceRangeFilterProps {
  /** Menor e maior preço do catálogo. */
  bounds: { min: EthString; max: EthString };
  /** Faixa aplicada (da URL). */
  value: PriceRange;
  /** Valores iguais aos limites vão como `undefined` (sem filtro). */
  onApply: (min?: EthString, max?: EthString) => void;
}

const STEP = 0.01;
/** Número do slider → texto do campo ("0.5", "12.3"). */
const toText = (value: number) => String(Number(value.toFixed(2)));

/**
 * Faixa de preço: slider de dois polegares (setas do teclado movem 0,01 ETH)
 * + campos numéricos para precisão (aceitam vírgula ou ponto) + Aplicar.
 */
export function PriceRangeFilter({ bounds, value, onApply }: PriceRangeFilterProps) {
  const id = useId();
  const errorId = `${id}-erro`;
  const initial = (): { min: string; max: string } => ({
    min: value.min ?? bounds.min,
    max: value.max ?? bounds.max,
  });
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  // Filtro mudou por fora (chip removido, voltar do navegador): sincroniza os campos.
  const [synced, setSynced] = useState(value);
  if (synced.min !== value.min || synced.max !== value.max) {
    setSynced(value);
    setText(initial());
    setError(null);
  }

  const lower = Number(bounds.min);
  const upper = Number(bounds.max);
  const parsedMin = parseEthInput(text.min);
  const parsedMax = parseEthInput(text.max);
  const sliderValue = [
    Math.min(Math.max(parsedMin ? Number(parsedMin) : lower, lower), upper),
    Math.min(Math.max(parsedMax ? Number(parsedMax) : upper, lower), upper),
  ];

  const apply = () => {
    const min = text.min.trim() ? parseEthInput(text.min) : bounds.min;
    const max = text.max.trim() ? parseEthInput(text.max) : bounds.max;
    if (!min || !max) {
      setError('Informe valores válidos em ETH (ex.: 0,5).');
      return;
    }
    if (compare(min, max) > 0) {
      setError('O preço mínimo não pode ser maior que o máximo.');
      return;
    }
    setError(null);
    onApply(
      compare(min, bounds.min) <= 0 ? undefined : min,
      compare(max, bounds.max) >= 0 ? undefined : max,
    );
  };

  const shownMin = parsedMin ?? bounds.min;
  const shownMax = parsedMax ?? bounds.max;

  return (
    <fieldset className="grid gap-4">
      <legend className="mb-3 text-body-lg font-bold">Faixa de preço</legend>
      <p className="text-caption text-muted-foreground">
        Preço: {formatEth(shownMin, { unit: false })} – {formatEth(shownMax)}
      </p>
      <Slider
        min={lower}
        max={upper}
        step={STEP}
        minStepsBetweenThumbs={0}
        value={sliderValue}
        onValueChange={([min = lower, max = upper]) => {
          setError(null);
          setText({ min: toText(min), max: toText(max) });
        }}
        thumbLabels={['Preço mínimo', 'Preço máximo']}
      />
      <div className="grid grid-cols-2 gap-3">
        {(['min', 'max'] as const).map((key) => (
          <div key={key} className="grid gap-1.5">
            <label htmlFor={`${id}-${key}`} className="text-caption text-muted-foreground">
              {key === 'min' ? 'Mínimo (ETH)' : 'Máximo (ETH)'}
            </label>
            <Input
              id={`${id}-${key}`}
              inputMode="decimal"
              autoComplete="off"
              value={text[key]}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => {
                setError(null);
                setText((current) => ({ ...current, [key]: event.target.value }));
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  apply();
                }
              }}
            />
          </div>
        ))}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-caption text-destructive-text">
          {error}
        </p>
      )}
      <Button type="button" variant="outline" onClick={apply}>
        Aplicar
      </Button>
    </fieldset>
  );
}
