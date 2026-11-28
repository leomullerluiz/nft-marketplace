import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AuthResponse } from '@/contracts';
import { SESSION_STORAGE_KEY, readStoredSession } from './session-storage';
import { createSessionStore } from './session-store';

const NOW = new Date('2026-11-28T12:00:00.000Z');

function authFor(userId = 'u-ana', ttlMs = 30 * 60_000): AuthResponse {
  return {
    user: {
      id: userId,
      username: userId.replace('u-', ''),
      displayName: 'Ana Souza',
      email: `${userId.replace('u-', '')}@kurio.dev`,
      avatarUrl: null,
    },
    session: {
      token: `tok_${userId}_${'x'.repeat(16)}`,
      expiresAt: new Date(Date.now() + ttlMs).toISOString(),
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('createSessionStore', () => {
  it('unknown → anonymous sem sessão salva', () => {
    const store = createSessionStore();
    expect(store.getState()).toEqual({ status: 'unknown' });
    expect(store.beginBootstrap()).toBeNull();
    store.setAnonymous();
    expect(store.getState()).toEqual({ status: 'anonymous' });
    expect(store.getToken()).toBeNull();
  });

  it('bootstrap lê o token salvo (vai na requisição de validação)', () => {
    const auth = authFor();
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        token: auth.session.token,
        expiresAt: auth.session.expiresAt,
        userId: 'u-ana',
      }),
    );
    const store = createSessionStore();
    expect(store.beginBootstrap()).toMatchObject({ userId: 'u-ana' });
    expect(store.getToken()).toBe(auth.session.token);
    expect(store.getState().status).toBe('unknown');
  });

  it('ignora sessão salva corrompida', () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{"token":1}');
    expect(createSessionStore().beginBootstrap()).toBeNull();
    localStorage.setItem(SESSION_STORAGE_KEY, 'não é json');
    expect(createSessionStore().beginBootstrap()).toBeNull();
  });

  it('authenticate grava só token, validade e id (nunca senha) e avisa os ouvintes', () => {
    const store = createSessionStore();
    const listener = vi.fn();
    store.subscribe(listener);
    const auth = authFor();
    store.authenticate(auth);
    expect(store.getState()).toEqual({
      status: 'authenticated',
      user: auth.user,
      expiresAt: auth.session.expiresAt,
    });
    expect(store.getToken()).toBe(auth.session.token);
    expect(JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? '{}')).toEqual({
      token: auth.session.token,
      expiresAt: auth.session.expiresAt,
      userId: 'u-ana',
    });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('authenticated → expired → authenticated', () => {
    const store = createSessionStore();
    store.authenticate(authFor());
    expect(store.expire('/checkout/pagamento')).toBe('u-ana');
    expect(store.getState()).toEqual({
      status: 'expired',
      previousUserId: 'u-ana',
      returnTo: '/checkout/pagamento',
    });
    expect(store.getToken()).toBeNull();
    expect(readStoredSession()).toBeNull();

    store.authenticate(authFor('u-bruno'));
    expect(store.getState()).toMatchObject({ status: 'authenticated', user: { id: 'u-bruno' } });
  });

  it('expire só vale a partir de authenticated', () => {
    const store = createSessionStore();
    store.setAnonymous();
    expect(store.expire('/')).toBeNull();
    expect(store.getState().status).toBe('anonymous');
  });

  it('setAnonymous com keepStorage preserva a sessão salva (falha de rede)', () => {
    const store = createSessionStore();
    store.authenticate(authFor());
    store.setAnonymous({ keepStorage: true });
    expect(readStoredSession()).not.toBeNull();
    store.setAnonymous();
    expect(readStoredSession()).toBeNull();
  });

  it('expiração proativa: o timer dispara no expiresAt', () => {
    vi.useFakeTimers({ now: NOW });
    const store = createSessionStore();
    const onExpire = vi.fn();
    store.setExpiryHandler(onExpire);
    store.authenticate(authFor('u-ana', 10_000));

    vi.advanceTimersByTime(9_999);
    expect(onExpire).not.toHaveBeenCalled();
    expect(store.isPastExpiry()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(store.isPastExpiry()).toBe(true);
  });

  it('logout cancela o timer de expiração', () => {
    vi.useFakeTimers({ now: NOW });
    const store = createSessionStore();
    const onExpire = vi.fn();
    store.setExpiryHandler(onExpire);
    store.authenticate(authFor('u-ana', 10_000));
    store.setAnonymous();
    vi.advanceTimersByTime(60_000);
    expect(onExpire).not.toHaveBeenCalled();
  });

  it('nova sessão reagenda o timer pela nova validade', () => {
    vi.useFakeTimers({ now: NOW });
    const store = createSessionStore();
    const onExpire = vi.fn();
    store.setExpiryHandler(onExpire);
    store.authenticate(authFor('u-ana', 10_000));
    vi.advanceTimersByTime(5_000);
    store.authenticate(authFor('u-ana', 60_000));
    vi.advanceTimersByTime(10_000);
    expect(onExpire).not.toHaveBeenCalled();
    vi.advanceTimersByTime(50_000);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('dispose remove ouvintes e o timer', () => {
    vi.useFakeTimers({ now: NOW });
    const store = createSessionStore();
    const listener = vi.fn();
    const onExpire = vi.fn();
    store.subscribe(listener);
    store.setExpiryHandler(onExpire);
    store.authenticate(authFor('u-ana', 1_000));
    store.dispose();
    store.setAnonymous();
    vi.advanceTimersByTime(5_000);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(onExpire).not.toHaveBeenCalled();
  });
});
