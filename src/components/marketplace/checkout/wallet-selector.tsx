import type { ReactNode } from 'react';
import { RadioGroup } from '@/components/ui/radio-group';
import type { Wallet } from '@/contracts';
import { cn } from '@/lib/utils';
import { WalletOption } from './wallet-option';

export interface WalletSelectorProps {
  wallets: Wallet[];
  value: string | null;
  onChange: (walletId: string) => void;
  /** Nome do grupo ("Carteira conectada"). */
  label: string;
  /** Status exibido na carteira escolhida ("Conectada"). */
  status?: string;
  menuFor?: (wallet: Wallet) => ReactNode;
  className?: string;
}

/** Escolha da carteira (radiogroup: setas movem a seleção). */
export function WalletSelector({
  wallets,
  value,
  onChange,
  label,
  status,
  menuFor,
  className,
}: WalletSelectorProps) {
  return (
    <RadioGroup
      aria-label={label}
      value={value ?? ''}
      onValueChange={onChange}
      className={cn('grid gap-3', className)}
    >
      {wallets.map((wallet) => (
        <WalletOption
          key={wallet.id}
          wallet={wallet}
          selected={wallet.id === value}
          status={wallet.id === value ? status : undefined}
          menu={menuFor?.(wallet)}
        />
      ))}
    </RadioGroup>
  );
}
