import { Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface FavoriteButtonProps {
  nftName: string;
  pressed: boolean;
  onToggle: () => void;
  /** Requisição em andamento: `aria-busy` (cliques continuam valendo; o último vence). */
  pending?: boolean;
  disabled?: boolean;
  /** `icon`: só o coração (card, barra do mobile); `labeled`: coração + "Favoritar"/"Favoritado". */
  variant?: 'icon' | 'labeled';
  className?: string;
}

/**
 * Coração de favoritar com `aria-pressed`. O estado não depende só de cor:
 * ícone preenchido e, na versão com texto, "Favoritado".
 */
export function FavoriteButton({
  nftName,
  pressed,
  onToggle,
  pending = false,
  disabled = false,
  variant = 'icon',
  className,
}: FavoriteButtonProps) {
  const icon = <Heart aria-hidden="true" className={cn(pressed && 'fill-current')} />;
  if (variant === 'labeled') {
    return (
      <Button
        type="button"
        variant="outline"
        aria-pressed={pressed}
        aria-busy={pending || undefined}
        disabled={disabled}
        onClick={onToggle}
        className={cn(pressed && 'border-coral text-coral', className)}
      >
        {icon}
        {pressed ? 'Favoritado' : 'Favoritar'}
      </Button>
    );
  }
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={pressed ? `Remover ${nftName} dos favoritos` : `Favoritar ${nftName}`}
      aria-pressed={pressed}
      aria-busy={pending || undefined}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        'relative z-10 rounded-full border border-border bg-card/90 text-foreground backdrop-blur hover:bg-primary hover:text-primary-foreground',
        pressed && 'text-coral',
        className,
      )}
    >
      {icon}
    </Button>
  );
}
