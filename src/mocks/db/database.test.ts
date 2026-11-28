import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFixtures, SCHEMA_VERSION } from '../fixtures';
import {
  DB_STORAGE_KEY,
  getDb,
  loadDb,
  mutate,
  nextSequence,
  persistNow,
  persistOnPageExit,
  resetDb,
  schedulePersist,
  snapshotDb,
} from './database';
import { hashPassword, verifyPassword } from './services/password';

afterEach(() => {
  vi.useRealTimers();
});

describe('banco simulado', () => {
  it('reset volta exatamente ao estado das fixtures', () => {
    mutate((db) => {
      db.nfts[0]!.price = '99' as never;
      db.newsletter.push('x@kurio.dev');
    });
    resetDb();
    expect(snapshotDb()).toEqual(createFixtures(42));
  });

  it('persiste e recupera após "refresh" (novo load)', () => {
    mutate((db) => db.newsletter.push('ana@kurio.dev'));
    persistNow();
    mutate((db) => db.newsletter.push('nao-gravado@kurio.dev'));
    // Simula refresh: o que está no storage volta; o que não foi gravado some.
    localStorage.setItem(DB_STORAGE_KEY, localStorage.getItem(DB_STORAGE_KEY)!);
    const reloaded = loadDb();
    expect(reloaded.newsletter).toEqual(['ana@kurio.dev']);
  });

  it('gravação com debounce: várias mutações → uma escrita', () => {
    vi.useFakeTimers();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    for (let i = 0; i < 5; i += 1) mutate((db) => db.newsletter.push(`${i}@kurio.dev`));
    expect(setItem).not.toHaveBeenCalledWith(DB_STORAGE_KEY, expect.anything());
    vi.advanceTimersByTime(100);
    expect(setItem.mock.calls.filter(([key]) => key === DB_STORAGE_KEY)).toHaveLength(1);
    setItem.mockRestore();
  });

  it('grava o pendente ao sair da página (refresh logo após uma mutação)', () => {
    vi.useFakeTimers();
    const stop = persistOnPageExit();
    mutate((db) => db.newsletter.push('pagehide@kurio.dev'));
    window.dispatchEvent(new Event('pagehide'));
    expect(JSON.parse(localStorage.getItem(DB_STORAGE_KEY)!).newsletter).toContain(
      'pagehide@kurio.dev',
    );

    mutate((db) => db.newsletter.push('oculta@kurio.dev'));
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(JSON.parse(localStorage.getItem(DB_STORAGE_KEY)!).newsletter).toContain(
      'oculta@kurio.dev',
    );

    stop();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    window.dispatchEvent(new Event('pagehide'));
    expect(setItem).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('versão de schema ou semente diferente → recria a partir das fixtures', () => {
    const stale = {
      ...createFixtures(42),
      meta: { schemaVersion: SCHEMA_VERSION + 1, seed: 42, sequence: 0 },
    };
    stale.newsletter = ['antigo@kurio.dev'];
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(stale));
    expect(loadDb().newsletter).toEqual([]);

    localStorage.setItem(
      DB_STORAGE_KEY,
      JSON.stringify({ ...stale, meta: { schemaVersion: SCHEMA_VERSION, seed: 7, sequence: 0 } }),
    );
    expect(loadDb().newsletter).toEqual([]);
  });

  it('JSON corrompido no storage não quebra', () => {
    localStorage.setItem(DB_STORAGE_KEY, '{quebrado');
    expect(loadDb().nfts).toHaveLength(60);
  });

  it('storage cheio: segue em memória', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    mutate((db) => db.newsletter.push('a@kurio.dev'));
    expect(() => persistNow()).not.toThrow();
    expect(getDb().newsletter).toContain('a@kurio.dev');
    setItem.mockRestore();
  });

  it('snapshot é cópia, não o objeto vivo', () => {
    const snapshot = snapshotDb();
    snapshot.newsletter.push('x');
    expect(getDb().newsletter).not.toContain('x');
  });

  it('sequência determinística e persistida', () => {
    expect(nextSequence()).toBe(1);
    expect(nextSequence()).toBe(2);
    schedulePersist();
    persistNow();
    expect(JSON.parse(localStorage.getItem(DB_STORAGE_KEY)!).meta.sequence).toBe(2);
  });
});

describe('senhas (PBKDF2)', () => {
  it('hash ≠ senha; verificação correta e incorreta', async () => {
    const stored = await hashPassword('Kurio@2026');
    expect(stored.hash).not.toContain('Kurio@2026');
    expect(stored.salt).toHaveLength(24);
    await expect(verifyPassword('Kurio@2026', stored)).resolves.toBe(true);
    await expect(verifyPassword('kurio@2026', stored)).resolves.toBe(false);
  });

  it('salt aleatório: mesma senha, hashes diferentes', async () => {
    const a = await hashPassword('Kurio@2026');
    const b = await hashPassword('Kurio@2026');
    expect(a.hash).not.toBe(b.hash);
  });

  it('os hashes das fixtures conferem com a senha do README', async () => {
    for (const user of getDb().users) {
      await expect(verifyPassword('Kurio@2026', user.password), user.email).resolves.toBe(true);
    }
  });

  it('hash de tamanho diferente não confere', async () => {
    await expect(
      verifyPassword('x', { salt: 'Z3WMcWsDqTTF8YHHYy9PZQ==', hash: 'curto' }),
    ).resolves.toBe(false);
  });
});
