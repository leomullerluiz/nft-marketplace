import { describe, expect, it, vi } from 'vitest';
import * as announceModule from '@/lib/announce';
import { CART_TOKEN_STORAGE_KEY, sessionBridge } from '@/services/http';
import { createTestQueryClient } from '@/test/query-client';
import {
  clearPrivateSession,
  onPrivateSessionReset,
  removeCheckoutStorage,
} from './clear-private-session';

function populatedClient() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(['private', 'u-ana', 'favorites'], ['emerald-ape-042']);
  queryClient.setQueryData(['private', 'u-ana', 'wallets'], [{ id: 'w-ana-primary' }]);
  queryClient.setQueryData(['private', 'u-ana', 'orders', 'detail', 'ord_1'], { id: 'ord_1' });
  queryClient.setQueryData(['cart', 'user:u-ana'], { itemCount: 2 });
  queryClient.setQueryData(['session', 'u-ana'], { user: { id: 'u-ana' } });
  queryClient.setQueryData(['public', 'nfts', 'detail', 'emerald-ape-042'], {
    id: 'emerald-ape-042',
  });
  queryClient.setQueryData(['public', 'nfts', 'list', {}], { items: [] });
  return queryClient;
}

const keysOf = (queryClient: ReturnType<typeof createTestQueryClient>) =>
  queryClient
    .getQueryCache()
    .getAll()
    .map((query) => query.queryKey);

describe('clearPrivateSession', () => {
  it('remove os dados de ana e mantém só os públicos', () => {
    const queryClient = populatedClient();
    clearPrivateSession(queryClient);
    expect(keysOf(queryClient)).toEqual([
      ['public', 'nfts', 'detail', 'emerald-ape-042'],
      ['public', 'nfts', 'list', {}],
    ]);
  });

  it('cancela as queries privadas em andamento, não as públicas', () => {
    const queryClient = populatedClient();
    const cancel = vi.spyOn(queryClient, 'cancelQueries');
    clearPrivateSession(queryClient);
    expect(cancel.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ['private'],
      ['cart'],
      ['session'],
    ]);
  });

  it('reinicia o socket da sessão (resetSession registrado pela SPEC-16)', () => {
    const socket = { resetSession: vi.fn() };
    const unregister = onPrivateSessionReset(socket.resetSession);
    clearPrivateSession(createTestQueryClient());
    expect(socket.resetSession).toHaveBeenCalledTimes(1);
    unregister();
    clearPrivateSession(createTestQueryClient());
    expect(socket.resetSession).toHaveBeenCalledTimes(1);
  });

  it('falha de um registrado não interrompe a limpeza', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const unregister = onPrivateSessionReset(() => {
      throw new Error('socket');
    });
    const queryClient = populatedClient();
    clearPrivateSession(queryClient);
    expect(keysOf(queryClient)).toHaveLength(2);
    expect(error).toHaveBeenCalled();
    unregister();
    error.mockRestore();
  });

  it('remove o rascunho de checkout de ana no logout', () => {
    sessionStorage.setItem('kurio:checkout-draft:u-ana', '{"name":"Ana"}');
    localStorage.setItem('kurio:checkout-attempt:u-ana', '{"key":"…"}');
    sessionStorage.setItem('kurio:mock-scenario', '["default"]');
    clearPrivateSession(createTestQueryClient(), { keepDraftsOf: null });
    expect(sessionStorage.getItem('kurio:checkout-draft:u-ana')).toBeNull();
    expect(localStorage.getItem('kurio:checkout-attempt:u-ana')).toBeNull();
    expect(sessionStorage.getItem('kurio:mock-scenario')).toBe('["default"]');
  });

  it('na expiração, mantém só o rascunho de quem expirou', () => {
    sessionStorage.setItem('kurio:checkout-draft:u-ana', 'ana');
    sessionStorage.setItem('kurio:checkout-draft:u-bruno', 'bruno');
    clearPrivateSession(createTestQueryClient(), { keepDraftsOf: 'u-ana' });
    expect(sessionStorage.getItem('kurio:checkout-draft:u-ana')).toBe('ana');
    expect(sessionStorage.getItem('kurio:checkout-draft:u-bruno')).toBeNull();
  });

  it('gera um novo carrinho de visitante', () => {
    const before = sessionBridge.getCartToken();
    clearPrivateSession(createTestQueryClient());
    const after = sessionBridge.getCartToken();
    expect(after).not.toBe(before);
    expect(localStorage.getItem(CART_TOKEN_STORAGE_KEY)).toBe(after);
  });

  it('anuncia a mensagem pedida', () => {
    const spy = vi.spyOn(announceModule, 'announce');
    clearPrivateSession(createTestQueryClient(), { announcement: 'Você saiu da sua conta' });
    expect(spy).toHaveBeenCalledWith('Você saiu da sua conta');
    spy.mockRestore();
  });
});

describe('removeCheckoutStorage', () => {
  it('não apaga chaves com id parecido', () => {
    sessionStorage.setItem('kurio:checkout-draft:u-ana', 'ana');
    sessionStorage.setItem('kurio:checkout-draft:u-anabela', 'anabela');
    removeCheckoutStorage('u-ana');
    expect(sessionStorage.getItem('kurio:checkout-draft:u-ana')).toBe('ana');
    expect(sessionStorage.getItem('kurio:checkout-draft:u-anabela')).toBeNull();
  });
});
