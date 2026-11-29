import {
  formatEth,
  formatEthFull,
  formatEthSpoken,
  isEthTruncated,
  isZero,
  type EthString,
} from '@/lib/eth';
import { cn } from '@/lib/utils';

export interface EthAmountProps {
  value: EthString;
  /** Desconto: "− 0.238 ETH" na tela (o rótulo da linha diz que é desconto). */
  negative?: boolean;
  className?: string;
}

/**
 * Valor em ETH: na tela com ponto, como no Figma ("1.206 ETH"); para leitores
 * de tela com vírgula decimal ("1,206 ETH"), senão o valor é lido como
 * "mil duzentos e seis". Valor truncado mostra o completo no `title`.
 */
export function EthAmount({ value, negative = false, className }: EthAmountProps) {
  return (
    <span
      className={cn('whitespace-nowrap tabular-nums', className)}
      title={isEthTruncated(value) ? formatEthFull(value) : undefined}
    >
      <span aria-hidden="true">
        {negative && !isZero(value) ? '− ' : ''}
        {formatEth(value)}
      </span>
      <span className="sr-only">{formatEthSpoken(value)}</span>
    </span>
  );
}
