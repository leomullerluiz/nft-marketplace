import { WifiOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export type OfflineBannerStatus = 'reconnecting' | 'offline';

/** Aviso não bloqueante de queda do tempo real (some ao reconectar). */
export function OfflineBanner({
  status,
  className,
}: {
  status: OfflineBannerStatus;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        'flex items-center justify-center gap-2 border-b border-amber/40 bg-secondary px-4 py-2 text-caption',
        className,
      )}
    >
      <WifiOff aria-hidden="true" className="size-4 shrink-0 text-amber" />
      {status === 'offline'
        ? 'Você está sem conexão. As atualizações em tempo real voltam quando a rede voltar.'
        : 'Conexão em tempo real perdida. Tentando reconectar…'}
    </div>
  );
}
