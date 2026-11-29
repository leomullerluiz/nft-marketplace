import { Tag, X } from 'lucide-react';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface PromoCodeInputProps {
  /** Cupom aplicado (mostra o chip com "Remover"). */
  appliedCode?: string | null;
  /** Devolve `true` se aplicou (limpa o campo). */
  onApply: (code: string) => Promise<boolean> | boolean;
  onRemove: () => void;
  /** Mensagem de erro (inválido/expirado), ligada ao campo. */
  error?: string | null;
  /** Digitou de novo: o erro anterior some. */
  onEdit?: () => void;
  pending?: boolean;
  /** `pill`: campo arredondado do mobile (Figma). */
  variant?: 'default' | 'pill';
  className?: string;
}

/** Código promocional: Enter ou "Aplicar"; erro no campo com o foco mantido nele. */
export function PromoCodeInput({
  appliedCode,
  onApply,
  onRemove,
  error,
  onEdit,
  pending = false,
  variant = 'default',
  className,
}: PromoCodeInputProps) {
  const id = useId();
  const errorId = `${id}-erro`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState('');

  if (appliedCode) {
    return (
      <div className={cn('flex flex-wrap items-center justify-between gap-2', className)}>
        <p className="flex items-center gap-2 text-body">
          <Tag aria-hidden="true" className="size-4 text-success" />
          Cupom{' '}
          <span className="rounded-full border border-success px-2 font-bold">
            {appliedCode}
          </span>{' '}
          aplicado
        </p>
        <Button
          type="button"
          variant="link"
          size="sm"
          disabled={pending}
          onClick={onRemove}
          aria-label={`Remover cupom ${appliedCode}`}
        >
          <X aria-hidden="true" />
          Remover
        </Button>
      </div>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const value = code.trim();
    if (!value) {
      inputRef.current?.focus();
      return;
    }
    const applied = await onApply(value);
    if (applied) setCode('');
    else inputRef.current?.focus();
  };

  const pill = variant === 'pill';
  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className={cn('grid gap-1.5', className)}
    >
      <label htmlFor={id} className={cn('text-body font-bold', pill && 'sr-only')}>
        Código promocional
      </label>
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          id={id}
          value={code}
          placeholder={pill ? 'Código promocional' : 'Ex.: KURIO10'}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            setCode(event.target.value);
            if (error) onEdit?.();
          }}
          className={cn('uppercase placeholder:normal-case', pill && 'rounded-full')}
        />
        <Button type="submit" variant="outline" loading={pending} shape={pill ? 'pill' : 'default'}>
          Aplicar
        </Button>
      </div>
      {error && (
        <p id={errorId} className="text-caption text-destructive-text">
          {error}
        </p>
      )}
    </form>
  );
}
