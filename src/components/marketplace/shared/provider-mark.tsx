import type { WalletProvider } from '@/contracts';
import { cn } from '@/lib/utils';

const MARKS: Record<WalletProvider, { letter: string; className: string }> = {
  metamask: { letter: 'M', className: 'bg-[#E2761B] text-white' },
  coinbase: { letter: 'C', className: 'bg-[#0052FF] text-white' },
  walletconnect: { letter: 'W', className: 'bg-[#3B99FC] text-white' },
};

/** Marca do provedor (decorativa; o nome vai em texto ao lado). */
export function ProviderMark({
  provider,
  className,
}: {
  provider: WalletProvider;
  className?: string;
}) {
  const mark = MARKS[provider];
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-full font-sans text-caption font-bold',
        mark.className,
        className,
      )}
    >
      {mark.letter}
    </span>
  );
}
