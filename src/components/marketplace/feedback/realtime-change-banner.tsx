import { RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface RealtimeChangeNotice {
  id: number;
  messages: string[];
}

interface RealtimeChangeBannerProps {
  changes: readonly RealtimeChangeNotice[];
  onDismiss: (id: number) => void;
  className?: string;
}

/**
 * Mudanças em tempo real que afetam o que a pessoa está vendo (preço,
 * esgotou). O anúncio para leitores de tela sai pelo `LiveRegion`; o banner
 * é visual e dispensável.
 */
export function RealtimeChangeBanner({ changes, onDismiss, className }: RealtimeChangeBannerProps) {
  if (changes.length === 0) return null;
  return (
    <section
      aria-label="Atualizações em tempo real"
      className={cn('container grid gap-2 pt-4', className)}
    >
      {changes.map((change) => (
        <div
          key={change.id}
          className="flex items-start gap-3 rounded-md border border-primary/60 bg-secondary px-4 py-3 text-body"
        >
          <RefreshCw aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-foreground" />
          <div className="grid flex-1 gap-1">
            {change.messages.map((message) => (
              <p key={message}>{message}</p>
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Dispensar aviso"
            onClick={() => onDismiss(change.id)}
          >
            <X />
          </Button>
        </div>
      ))}
    </section>
  );
}
