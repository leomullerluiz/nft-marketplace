import { MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NETWORK_LABELS, WALLET_PROVIDER_LABELS, type Wallet } from '@/contracts';
import { cn } from '@/lib/utils';
import { AddressText } from '../shared/address-text';
import { ProviderMark } from '../shared/provider-mark';

interface WalletCardProps {
  wallet: Wallet;
  onEdit?: () => void;
  onRemove?: () => void;
  className?: string;
}

/** Carteira salva: provedor, apelido, endereço (copiar), rede e menu ⋮ (Editar, Remover). */
export function WalletCard({ wallet, onEdit, onRemove, className }: WalletCardProps) {
  return (
    <article
      aria-label={`${wallet.label}, ${WALLET_PROVIDER_LABELS[wallet.provider]}`}
      className={cn(
        'flex items-start gap-3 rounded-lg border border-border bg-card p-4',
        className,
      )}
    >
      <ProviderMark provider={wallet.provider} />
      <div className="grid min-w-0 flex-1 gap-1">
        <p className="font-bold">
          {wallet.label}{' '}
          <span className="font-normal text-muted-foreground">
            · {WALLET_PROVIDER_LABELS[wallet.provider]}
          </span>
        </p>
        <AddressText address={wallet.address} className="text-caption" />
        <p className="text-caption text-muted-foreground">
          {NETWORK_LABELS[wallet.network]}
          {wallet.ensName ? ` · ${wallet.ensName}` : ''}
          {wallet.sameAsPrimary ? ' · Igual à carteira principal' : ''}
        </p>
      </div>
      {(onEdit || onRemove) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              data-slot={wallet.slot}
              aria-label={`Ações da carteira ${wallet.label}`}
            >
              <MoreVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {onEdit && (
              <DropdownMenuItem onSelect={onEdit}>
                <Pencil aria-hidden="true" /> Editar
              </DropdownMenuItem>
            )}
            {onRemove && (
              <DropdownMenuItem onSelect={onRemove} className="text-destructive-text">
                <Trash2 aria-hidden="true" /> Remover
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </article>
  );
}
