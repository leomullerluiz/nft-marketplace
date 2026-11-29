import { afterEach, describe, expect, it } from 'vitest';
import { afterStartup, setStartupGate } from './startup-gate';

afterEach(() => setStartupGate(Promise.resolve()));

describe('startup gate', () => {
  it('aberta por padrão', async () => {
    await expect(afterStartup()).resolves.toBeUndefined();
  });

  it('espera o que foi registrado; falha não trava', async () => {
    let release!: () => void;
    setStartupGate(new Promise<void>((resolve) => (release = resolve)));
    let passed = false;
    const waiting = afterStartup().then(() => (passed = true));
    await Promise.resolve();
    expect(passed).toBe(false);
    release();
    await waiting;
    expect(passed).toBe(true);

    setStartupGate(Promise.reject(new Error('sem service worker')));
    await expect(afterStartup()).resolves.toBeUndefined();
  });
});
