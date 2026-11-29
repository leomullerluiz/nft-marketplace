import { truncateAddress } from '@/lib/address';
import { cn } from '@/lib/utils';
import { CopyButton } from '../product/copy-button';

interface AddressTextProps {
  address: string;
  /** Botão "Copiar endereço" com confirmação acessível. */
  copyable?: boolean;
  /** Nome do botão de copiar (padrão "Copiar endereço completo"). */
  copyLabel?: string;
  className?: string;
}

/** Endereço truncado no meio (`0xA91F…E82C`), completo no `title` e no copiar. */
export function AddressText({
  address,
  copyable = true,
  copyLabel = 'Copiar endereço completo',
  className,
}: AddressTextProps) {
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <span className="font-mono tabular-nums" title={address}>
        {truncateAddress(address)}
      </span>
      {copyable && <CopyButton value={address} label={copyLabel} />}
    </span>
  );
}
