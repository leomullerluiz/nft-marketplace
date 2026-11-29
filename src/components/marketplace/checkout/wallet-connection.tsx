import { AlertCircle, CheckCircle2, Plug } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type WalletConnectionState = 'disconnected' | 'connecting' | 'connected' | 'rejected';

export interface WalletConnectionProps {
  status: WalletConnectionState;
  /** Carteira escolhida ("Principal"). */
  walletLabel: string;
  networkLabel: string;
  onConnect: () => void;
  onDisconnect: () => void;
  /** Por que a revisão não abriu (ex.: "Conecte a carteira…"). */
  error?: string | null;
  disabled?: boolean;
  className?: string;
}

const TEXT: Record<WalletConnectionState, (label: string, network: string) => string> = {
  disconnected: (label, network) => `${label} não está conectada na rede ${network}.`,
  connecting: (label) => `Conectando ${label}…`,
  connected: (label, network) => `${label} conectada na rede ${network}.`,
  rejected: () => 'Conexão recusada pela carteira.',
};

/** Conexão simulada da carteira escolhida: conectar, recusa com nova tentativa e desconectar. */
export function WalletConnection({
  status,
  walletLabel,
  networkLabel,
  onConnect,
  onDisconnect,
  error,
  disabled = false,
  className,
}: WalletConnectionProps) {
  const Icon = status === 'connected' ? CheckCircle2 : status === 'rejected' ? AlertCircle : Plug;
  return (
    <div
      className={cn('grid gap-3 rounded-lg border border-border bg-secondary/40 p-4', className)}
    >
      <p
        role="status"
        className={cn(
          'flex items-center gap-2 text-body',
          status === 'connected' && 'text-success',
          status === 'rejected' && 'text-destructive-text',
        )}
      >
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        {TEXT[status](walletLabel, networkLabel)}
      </p>
      {error && status !== 'connected' && (
        <p className="text-caption text-destructive-text">{error}</p>
      )}
      {status === 'connected' ? (
        <Button type="button" variant="outline" onClick={onDisconnect} disabled={disabled}>
          Desconectar
        </Button>
      ) : (
        <Button
          type="button"
          onClick={onConnect}
          loading={status === 'connecting'}
          disabled={disabled}
        >
          {status === 'rejected' ? 'Tentar novamente' : 'Conectar carteira'}
        </Button>
      )}
    </div>
  );
}
