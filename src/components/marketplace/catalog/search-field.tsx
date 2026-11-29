import { Search } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface SearchFieldProps {
  /** Termo aplicado (da URL). */
  value: string;
  /** A cada tecla (a página aplica com debounce). */
  onChange: (text: string) => void;
  /** Enter ou botão: aplica na hora. */
  onSubmit: (text: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
}

/** Campo de busca (`role="search"`), sincronizado com a URL. */
export function SearchField({
  value,
  onChange,
  onSubmit,
  label = 'Buscar NFTs',
  placeholder = 'Explorar coleções',
  className,
}: SearchFieldProps) {
  const id = useId();
  const [text, setText] = useState(value);
  // Termo mudou por fora (voltar do navegador, chip removido): mostra o atual.
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    setSynced(value);
    setText(value);
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(text);
  };

  return (
    <form role="search" aria-label={label} onSubmit={submit} className={cn('w-full', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Input
        id={id}
        type="search"
        value={text}
        placeholder={placeholder}
        maxLength={60}
        onChange={(event) => {
          setText(event.target.value);
          onChange(event.target.value);
        }}
        endAdornment={
          <Button type="submit" variant="ghost" size="icon" className="size-8" aria-label="Buscar">
            <Search />
          </Button>
        }
      />
    </form>
  );
}
