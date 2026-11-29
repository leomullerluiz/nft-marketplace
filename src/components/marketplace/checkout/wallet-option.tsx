import { useId, type ReactNode } from 'react';
import { RadioGroupItem } from '@/components/ui/radio-group';
import { NETWORK_LABELS, WALLET_PROVIDER_LABELS, type Wallet } from '@/contracts';
import { cn } from '@/lib/utils';
import { AddressText } from '../shared/address-text';
import { ProviderMark } from '../shared/provider-mark';

export interface WalletOptionProps {
  wallet: Wallet;
  selected: boolean;
  /** Menu ⋮ (fora do rádio: controle próprio). */
  menu?: ReactNode;
  /** Estado da conexão exibido na opção ("Conectada"). */
  status?: string;
  className?: string;
}

/**
 * Opção de carteira num `RadioGroup`: rádio com nome "apelido · provedor ·
 * rede", borda Primary e texto "Selecionada" quando escolhida.
 */
export function WalletOption({ wallet, selected, menu, status, className }: WalletOptionProps) {
  const id = useId();
  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg border bg-card p-4 transition-colors',
        selected ? 'border-primary' : 'border-border hover:border-input-strong',
        className,
      )}
    >
      <RadioGroupItem
        id={id}
        value={wallet.id}
        aria-label={`${wallet.label} · ${WALLET_PROVIDER_LABELS[wallet.provider]} · ${NETWORK_LABELS[wallet.network]}`}
      />
      <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
        <ProviderMark provider={wallet.provider} />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
            <span className="min-w-0 break-words font-bold">{wallet.label}</span>
            {(selected || status) && (
              <span className="shrink-0 text-caption font-bold text-accent-foreground">
                {status ?? 'Selecionada'}
              </span>
            )}
          </span>
          <span className="text-caption text-muted-foreground">
            {WALLET_PROVIDER_LABELS[wallet.provider]} · {NETWORK_LABELS[wallet.network]}
          </span>
          <span className="text-caption text-muted-foreground">
            <AddressText address={wallet.ensName ?? wallet.address} copyable={false} />
          </span>
        </span>
      </label>
      {menu}
    </div>
  );
}
