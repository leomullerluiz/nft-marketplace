import { describe, expect, it } from 'vitest';
import { truncateMiddle } from './format';

describe('truncateMiddle', () => {
  it('trunca no meio e mantém valores curtos', () => {
    expect(truncateMiddle('0x7A42000000000000000000000000000000019E8a', 6, 4)).toBe('0x7A42…9E8a');
    expect(truncateMiddle('0x1234')).toBe('0x1234');
  });
});
