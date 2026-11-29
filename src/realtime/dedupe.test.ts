import { describe, expect, it } from 'vitest';
import { createDedupe } from './dedupe';

describe('createDedupe', () => {
  it('mesmo id é reconhecido como visto', () => {
    const dedupe = createDedupe();
    expect(dedupe.seen('a')).toBe(false);
    dedupe.add('a');
    expect(dedupe.seen('a')).toBe(true);
  });

  it('LRU: expulsa os mais antigos sem crescer indefinidamente', () => {
    const dedupe = createDedupe(3);
    ['a', 'b', 'c'].forEach(dedupe.add);
    dedupe.add('a'); // "a" volta a ser o mais recente
    dedupe.add('d');
    expect(dedupe.size).toBe(3);
    expect(dedupe.seen('b')).toBe(false);
    expect(['a', 'c', 'd'].every(dedupe.seen)).toBe(true);
    for (let index = 0; index < 1000; index += 1) dedupe.add(`x${index}`);
    expect(dedupe.size).toBe(3);
  });

  it('clear zera (nova sessão)', () => {
    const dedupe = createDedupe();
    dedupe.add('a');
    dedupe.clear();
    expect(dedupe.seen('a')).toBe(false);
  });
});
