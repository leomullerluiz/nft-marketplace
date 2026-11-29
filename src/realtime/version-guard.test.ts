import { describe, expect, it } from 'vitest';
import { createVersionGuard } from './version-guard';

describe('createVersionGuard', () => {
  it('aceita versão maior; ignora igual e menor', () => {
    const guard = createVersionGuard();
    expect(guard.isNewer('nft:a', 1)).toBe(true);
    guard.set('nft:a', 3);
    expect(guard.isNewer('nft:a', 4)).toBe(true);
    expect(guard.isNewer('nft:a', 3)).toBe(false);
    expect(guard.isNewer('nft:a', 2)).toBe(false);
  });

  it('observe vindo do REST eleva o piso (e nunca desce)', () => {
    const guard = createVersionGuard();
    guard.observe('nft:a', 7);
    expect(guard.isNewer('nft:a', 7)).toBe(false);
    expect(guard.isNewer('nft:a', 8)).toBe(true);
    guard.observe('nft:a', 2);
    expect(guard.get('nft:a')).toBe(7);
  });

  it('clear (nova sessão)', () => {
    const guard = createVersionGuard();
    guard.set('nft:a', 5);
    guard.clear();
    expect(guard.isNewer('nft:a', 1)).toBe(true);
  });
});
