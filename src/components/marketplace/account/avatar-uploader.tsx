import { Camera, Trash2 } from 'lucide-react';
import { useId, useState, type ChangeEvent } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button, buttonVariants } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { AVATAR_MAX_BYTES, AVATAR_MIME_TYPES, AvatarFileSchema } from '@/contracts';
import { cn } from '@/lib/utils';

export interface AvatarUploaderProps {
  /** Imagem atual (ou preview local); `null` mostra as iniciais. */
  src: string | null;
  name: string;
  onSelect: (file: File) => void;
  onRemove: () => void;
  uploading?: boolean;
  /** Erro do servidor (o de tipo/tamanho é validado aqui antes de enviar). */
  error?: string | null;
  className?: string;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** Foto do perfil: "Alterar" (PNG, JPG ou WebP até 2 MB) e "Remover"; sem foto, iniciais. */
export function AvatarUploader({
  src,
  name,
  onSelect,
  onRemove,
  uploading = false,
  error,
  className,
}: AvatarUploaderProps) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const [clientError, setClientError] = useState<string | null>(null);
  const message = clientError ?? error ?? null;

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const check = AvatarFileSchema.safeParse(file);
    if (!check.success) {
      setClientError(check.error.issues[0]?.message ?? 'Arquivo inválido');
      return;
    }
    setClientError(null);
    onSelect(file);
  };

  return (
    <div className={cn('flex flex-wrap items-center gap-4', className)}>
      <div className="relative" aria-busy={uploading || undefined}>
        {/* `key`: sem isso o Radix mantém o estado "imagem carregada" e não volta às iniciais. */}
        <Avatar key={src ?? 'sem-foto'} className="size-20 text-title">
          {src && <AvatarImage src={src} alt={`Foto do perfil de ${name}`} />}
          <AvatarFallback className="bg-secondary font-bold">{initials(name)}</AvatarFallback>
        </Avatar>
        {uploading && (
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50">
            <Spinner />
            <span className="sr-only">Enviando foto…</span>
          </span>
        )}
      </div>
      <div className="grid gap-2">
        <div className="flex flex-wrap gap-2">
          <input
            id={inputId}
            type="file"
            accept={AVATAR_MIME_TYPES.join(',')}
            className="peer sr-only"
            disabled={uploading}
            aria-describedby={[hintId, message ? errorId : null].filter(Boolean).join(' ')}
            aria-invalid={message ? true : undefined}
            onChange={pick}
          />
          <label
            htmlFor={inputId}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'cursor-pointer peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
            )}
          >
            <Camera aria-hidden="true" />
            Alterar foto
          </label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!src || uploading}
            onClick={() => {
              setClientError(null);
              onRemove();
            }}
          >
            <Trash2 aria-hidden="true" />
            Remover foto
          </Button>
        </div>
        <p id={hintId} className="text-tiny text-muted-foreground">
          PNG, JPG ou WebP, até {AVATAR_MAX_BYTES / 1024 / 1024} MB.
        </p>
        {message && (
          <p id={errorId} role="alert" className="text-caption text-destructive-text">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
