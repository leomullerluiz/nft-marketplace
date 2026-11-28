import { waitFor } from '@testing-library/react';
import { http as mswHttp, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expireSessions } from '@/mocks/db/repositories/sessions';
import * as notifyModule from '@/lib/notify';
import { api } from '@/services/api';
import { sessionBridge } from '@/services/http';
import { FIXTURE_PASSWORD } from '@/test/mock-auth';
import { server } from '@/test/msw-server';
import { createTestSession } from '@/test/session';
import { SESSION_EXPIRED_TOAST_ID } from './session-controller';
import { SESSION_STORAGE_KEY, readStoredSession } from './session-storage';

const credentials = (user: 'ana' | 'bruno') => ({
  email: `${user}@kurio.dev`,
  password: FIXTURE_PASSWORD,
});

let stops: Array<() => void> = [];

function started() {
  const session = createTestSession();
  stops.push(session.controller.start());
  return session;
}

afterEach(() => {
  stops.forEach((stop) => stop());
  stops = [];
  vi.useRealTimers();
});

describe('bootstrap', () => {
  it('sem sessão salva vira visitante na hora', () => {
    const { store, navigator } = started();
    expect(store.getState().status).toBe('anonymous');
    expect(navigator.setSession).toHaveBeenLastCalledWith({ status: 'anonymous' });
  });

  it('recupera a sessão salva após refresh (GET /auth/session com o token)', async () => {
    const auth = await api.auth.login(credentials('ana'));
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        token: auth.session.token,
        expiresAt: auth.session.expiresAt,
        userId: 'u-ana',
      }),
    );
    const { store, navigator } = started();
    expect(store.getState().status).toBe('unknown');
    await waitFor(() => expect(store.getState().status).toBe('authenticated'));
    expect(store.getToken()).toBe(auth.session.token);
    expect(navigator.setSession).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'authenticated' }),
    );
  });

  it('401 na recuperação limpa a sessão e segue como visitante', async () => {
    const auth = await api.auth.login(credentials('ana'));
    expireSessions('u-ana');
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        token: auth.session.token,
        expiresAt: auth.session.expiresAt,
        userId: 'u-ana',
      }),
    );
    const { store } = started();
    await waitFor(() => expect(store.getState().status).toBe('anonymous'));
    expect(readStoredSession()).toBeNull();
  });

  it('validade já vencida nem consulta o servidor', async () => {
    const request = vi.fn();
    server.events.on('request:start', request);
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        token: `tok_${'a'.repeat(20)}`,
        expiresAt: '2020-01-01T00:00:00.000Z',
        userId: 'u-ana',
      }),
    );
    const { store } = started();
    await waitFor(() => expect(store.getState().status).toBe('anonymous'));
    expect(request).not.toHaveBeenCalled();
    server.events.removeAllListeners();
  });

  it('falha de rede não apaga a sessão salva (próximo refresh tenta de novo)', async () => {
    server.use(mswHttp.get('*/auth/session', () => HttpResponse.error()));
    const stored = {
      token: `tok_${'a'.repeat(20)}`,
      expiresAt: '2099-01-01T00:00:00.000Z',
      userId: 'u-ana',
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(stored));
    const { store } = started();
    await waitFor(() => expect(store.getState().status).toBe('anonymous'), { timeout: 3000 });
    expect(readStoredSession()).toEqual(stored);
  });
});

describe('expiração', () => {
  it('em rota pública: mantém a página e avisa com a ação "Entrar"', async () => {
    const warning = vi.spyOn(notifyModule.notify, 'warning');
    const { controller, store, navigator, at, queryClient } = started();
    await controller.login(credentials('ana'));
    queryClient.setQueryData(['private', 'u-ana', 'favorites'], ['x']);
    at('/nft/emerald-ape-042');

    await controller.handleExpired();

    expect(store.getState()).toEqual({
      status: 'expired',
      previousUserId: 'u-ana',
      returnTo: '/nft/emerald-ape-042',
    });
    expect(queryClient.getQueryData(['private', 'u-ana', 'favorites'])).toBeUndefined();
    expect(warning).toHaveBeenCalledWith(
      'Sua sessão expirou',
      expect.objectContaining({ id: SESSION_EXPIRED_TOAST_ID, action: expect.anything() }),
    );
    warning.mock.calls[0]?.[1]?.action?.onClick();
    expect(navigator.openAuthDialog).toHaveBeenCalledWith('entrar');
    warning.mockRestore();
  });

  it('em rota privada: reavalia o guard (vai ao login) e guarda o rascunho do checkout', async () => {
    const warning = vi.spyOn(notifyModule.notify, 'warning');
    const { controller, store, navigator, at } = started();
    await controller.login(credentials('ana'));
    sessionStorage.setItem('kurio:checkout-draft:u-ana', '{"name":"Ana"}');
    at('/checkout/pagamento', true);
    navigator.revalidate.mockClear();

    await controller.handleExpired();

    expect(store.getState()).toMatchObject({ status: 'expired', returnTo: '/checkout/pagamento' });
    expect(navigator.revalidate).toHaveBeenCalledTimes(1);
    expect(warning).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('kurio:checkout-draft:u-ana')).toBe('{"name":"Ana"}');
    warning.mockRestore();
  });

  it('proativa: o timer no expiresAt expira a sessão', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { controller, store } = started();
    await controller.login(credentials('ana'));
    const { expiresAt } = store.getState() as { expiresAt: string };
    await vi.advanceTimersByTimeAsync(Date.parse(expiresAt) - Date.now() + 1);
    await waitFor(() => expect(store.getState().status).toBe('expired'));
  });

  it('reativa: 401 SESSION_EXPIRED de qualquer requisição expira a sessão uma vez', async () => {
    const warning = vi.spyOn(notifyModule.notify, 'warning');
    const { controller, store } = started();
    await controller.login(credentials('ana'));
    expireSessions('u-ana');

    await Promise.allSettled([api.profile.get(), api.wallets.list(), api.favorites.list()]);

    await waitFor(() => expect(store.getState().status).toBe('expired'));
    expect(warning).toHaveBeenCalledTimes(1);
    warning.mockRestore();
  });

  it('401 de um token antigo não derruba a sessão atual', async () => {
    const { controller, store } = started();
    await controller.login(credentials('ana'));
    await controller.handleExpired('tok_antigo');
    expect(store.getState().status).toBe('authenticated');
  });

  it('ao voltar para a aba depois da validade, expira na hora', async () => {
    const { controller, store } = started();
    await controller.login(credentials('ana'));
    const past = vi.spyOn(store, 'isPastExpiry').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => expect(store.getState().status).toBe('expired'));
    past.mockRestore();
  });

  it('mesmo usuário entra de novo: volta para onde estava', async () => {
    const { controller, navigator, at } = started();
    await controller.login(credentials('ana'));
    at('/checkout/pagamento', true);
    await controller.handleExpired();
    sessionStorage.setItem('kurio:checkout-draft:u-ana', 'rascunho');

    await controller.login(credentials('ana'));

    expect(navigator.navigate).toHaveBeenLastCalledWith('/checkout/pagamento');
    expect(sessionStorage.getItem('kurio:checkout-draft:u-ana')).toBe('rascunho');
  });

  it('outro usuário entra após a expiração: descarta o rascunho e os dados da anterior', async () => {
    const { controller, store, queryClient, at } = started();
    await controller.login(credentials('ana'));
    at('/checkout/pagamento', true);
    await controller.handleExpired();
    sessionStorage.setItem('kurio:checkout-draft:u-ana', 'rascunho de ana');
    queryClient.setQueryData(['private', 'u-ana', 'wallets'], ['w-ana-primary']);

    await controller.login(credentials('bruno'));

    expect(store.getState()).toMatchObject({ user: { id: 'u-bruno' } });
    expect(sessionStorage.getItem('kurio:checkout-draft:u-ana')).toBeNull();
    expect(queryClient.getQueryData(['private', 'u-ana', 'wallets'])).toBeUndefined();
  });
});

describe('várias abas', () => {
  function storageEvent(newValue: string | null) {
    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_STORAGE_KEY, newValue }));
  }

  it('logout em outra aba encerra a sessão aqui', async () => {
    const { controller, store, queryClient, navigator, at } = started();
    await controller.login(credentials('ana'));
    queryClient.setQueryData(['private', 'u-ana', 'favorites'], ['x']);
    at('/favoritos', true);

    localStorage.removeItem(SESSION_STORAGE_KEY);
    storageEvent(null);

    await waitFor(() => expect(store.getState().status).toBe('anonymous'));
    expect(navigator.navigate).toHaveBeenLastCalledWith('/');
    expect(queryClient.getQueryData(['private', 'u-ana', 'favorites'])).toBeUndefined();
  });

  it('login de outro usuário em outra aba troca a sessão aqui sem sobrar dados', async () => {
    const { controller, store, queryClient } = started();
    await controller.login(credentials('ana'));
    queryClient.setQueryData(['private', 'u-ana', 'favorites'], ['x']);

    const bruno = await api.auth.login(credentials('bruno'));
    const value = JSON.stringify({
      token: bruno.session.token,
      expiresAt: bruno.session.expiresAt,
      userId: 'u-bruno',
    });
    localStorage.setItem(SESSION_STORAGE_KEY, value);
    storageEvent(value);

    await waitFor(() =>
      expect(store.getState()).toMatchObject({ status: 'authenticated', user: { id: 'u-bruno' } }),
    );
    expect(queryClient.getQueryData(['private', 'u-ana', 'favorites'])).toBeUndefined();
    expect(sessionBridge.getToken()).toBe(bruno.session.token);
  });

  it('ignora chaves que não são da sessão e o próprio token', async () => {
    const { controller, store } = started();
    await controller.login(credentials('ana'));
    window.dispatchEvent(new StorageEvent('storage', { key: 'outra-chave', newValue: null }));
    await controller.handleStorageChange(localStorage.getItem(SESSION_STORAGE_KEY));
    expect(store.getState().status).toBe('authenticated');
  });
});

describe('start/stop', () => {
  it('ao desligar, a camada HTTP deixa de enviar o token', async () => {
    const session = createTestSession();
    const stop = session.controller.start();
    await session.controller.login(credentials('ana'));
    expect(sessionBridge.getToken()).toMatch(/^tok_/);
    stop();
    expect(sessionBridge.getToken()).toBeNull();
  });

  it('logout sem sessão não faz nada', async () => {
    const logout = vi.spyOn(api.auth, 'logout');
    const { controller } = started();
    await controller.logout();
    expect(logout).not.toHaveBeenCalled();
    logout.mockRestore();
  });
});
