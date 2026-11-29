import { truncateMiddle } from './format';

/** Endereço de carteira truncado no meio (`0xA91F…E82C`); curtos ficam inteiros. */
export function truncateAddress(address: string, start = 6, end = 4): string {
  return truncateMiddle(address.trim(), start, end);
}
