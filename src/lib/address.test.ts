import { describe, expect, it } from 'vitest';
import { truncateAddress } from './address';

describe('truncateAddress', () => {
  it('trunca no meio como no Figma', () => {
    expect(truncateAddress('0xA91F3b5C7d9E0f1A2b3C4d5E6f7A8b9C0d1EE82C')).toBe('0xA91F…E82C');
  });

  it('não trunca strings curtas', () => {
    expect(truncateAddress('0xA91F')).toBe('0xA91F');
    expect(truncateAddress('0xA91F12345E82C'.slice(0, 11))).toBe('0xA91F12345');
  });

  it('Solana (base58) também', () => {
    expect(truncateAddress('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU')).toBe('7xKXtg…gAsU');
  });
});
