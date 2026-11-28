import { act, renderHook, waitFor } from '@testing-library/react';
import { delay, http as mswHttp } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import * as notifyModule from '@/lib/notify';
import { api } from '@/services/api';
import { http, sessionBridge } from '@/services/http';
import { FIXTURE_PASSWORD } from '@/test/mock-auth';
import { server } from '@/test/msw-server';
import { createTestSession } from '@/test/session';
import { cartKeys } from '../cart/cart.queries';
import { SESSION_STORAGE_KEY, readStoredSession } from './session-storage';
import { useSessionFacade } from './use-session-facade';

const ANA = { email: 'ana@kurio.dev', password: FIXTURE_PASSWORD };

async function setup() {
  const session = createTestSession();
  const stop = session.controller.start();
  const hook = renderHook(() => useSessionFacade(), { wrapper: session.Wrapper });
  await waitFor(() => expect(hook.result.current.state.status).toBe('anonymous'));
  return { ...session, ...hook, stop };
}

describe('useSessionFacade', () => {
  it('login bem-sucedido grava a sessão, navega para o destino e avisa', async () => {
    const success = vi.spyOn(notifyModule.notify, 'success');
    const { result, navigator } = await setup();

    let outcome: Awaited<ReturnType<typeof result.current.login>> | undefined;
    await act(async () => {
      outcome = await result.current.login(ANA, { returnTo: '/checkout/pagamento' });
    });

    expect(outcome).toMatchObject({ ok: true, user: { id: 'u-ana' } });
    expect(result.current.state).toMatchObject({ status: 'authenticated', user: { id: 'u-ana' } });
    expect(result.current.user?.displayName).toBeTruthy();
    expect(readStoredSession()).toMatchObject({ userId: 'u-ana' });
    // Nunca a senha.
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).not.toContain(FIXTURE_PASSWORD);
    expect(sessionBridge.getToken()).toMatch(/^tok_/);
    expect(navigator.navigate).toHaveBeenCalledWith('/checkout/pagamento');
    expect(success).toHaveBeenCalledWith('Login realizado');
    success.mockRestore();
  });

  it('destino externo é ignorado: vai para a Início', async () => {
    const { result, navigator } = await setup();
    await act(async () => {
      await result.current.login(ANA, { returnTo: '//evil.example' });
    });
    expect(navigator.navigate).toHaveBeenCalledWith('/');
  });

  it('com itens de visitante, junta o carrinho e renova o token de visitante', async () => {
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    const guestToken = sessionBridge.getCartToken();
    const merge = vi.spyOn(api.cart, 'merge');
    const { result, queryClient } = await setup();

    await act(async () => {
      await result.current.login(ANA);
    });

    expect(merge).toHaveBeenCalledWith({ guestCartToken: guestToken });
    expect(queryClient.getQueryData(cartKeys.detail('user:u-ana'))).toMatchObject({
      owner: { type: 'user', userId: 'u-ana' },
    });
    expect(sessionBridge.getCartToken()).not.toBe(guestToken);
    merge.mockRestore();
  });

  it('sem itens de visitante, não chama o merge', async () => {
    const merge = vi.spyOn(api.cart, 'merge');
    const { result } = await setup();
    await act(async () => {
      await result.current.login(ANA);
    });
    expect(merge).not.toHaveBeenCalled();
    merge.mockRestore();
  });

  it('INVALID_CREDENTIALS não grava nada e devolve o erro para o formulário', async () => {
    const { result, navigator } = await setup();
    let outcome: Awaited<ReturnType<typeof result.current.login>> | undefined;
    await act(async () => {
      outcome = await result.current.login({ email: 'ana@kurio.dev', password: 'errada' });
    });
    expect(outcome).toMatchObject({ ok: false, error: { code: 'INVALID_CREDENTIALS' } });
    expect(result.current.state.status).toBe('anonymous');
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(sessionBridge.getToken()).toBeNull();
    expect(navigator.navigate).not.toHaveBeenCalled();
  });

  it('cadastro com e-mail existente devolve o erro por campo', async () => {
    const { result } = await setup();
    let outcome: Awaited<ReturnType<typeof result.current.register>> | undefined;
    await act(async () => {
      outcome = await result.current.register({
        username: 'outra_ana',
        email: 'ana@kurio.dev',
        password: 'Senha@123',
      });
    });
    expect(outcome).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: 'EMAIL_TAKEN',
        fieldErrors: { email: 'Este e-mail já está cadastrado' },
      }),
    });
  });

  it('cadastro bem-sucedido já entra na conta', async () => {
    const { result } = await setup();
    await act(async () => {
      await result.current.register({
        username: 'nova_conta',
        email: 'nova@kurio.dev',
        password: 'Senha@123',
      });
    });
    expect(result.current.state).toMatchObject({
      status: 'authenticated',
      user: { username: 'nova_conta' },
    });
  });

  it('pending.login fica ativo durante o envio', async () => {
    // Atrasa a resposta e segue para o handler normal.
    server.use(mswHttp.post('*/auth/login', async () => void (await delay(100))));
    const { result } = await setup();
    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.login(ANA);
    });
    await waitFor(() => expect(result.current.pending.login).toBe(true));
    await act(async () => {
      await pending;
    });
    expect(result.current.pending.login).toBe(false);
  });

  it('logout revoga no servidor, limpa o storage e os dados privados', async () => {
    const { result, queryClient, navigator, at } = await setup();
    await act(async () => {
      await result.current.login(ANA);
    });
    const token = sessionBridge.getToken();
    queryClient.setQueryData(['private', 'u-ana', 'favorites'], ['emerald-ape-042']);
    at('/perfil', true);

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.state.status).toBe('anonymous');
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(queryClient.getQueryData(['private', 'u-ana', 'favorites'])).toBeUndefined();
    expect(navigator.navigate).toHaveBeenLastCalledWith('/');
    // Token revogado no servidor: não serve mais.
    await expect(
      http
        .get('/auth/session', { headers: { Authorization: `Bearer ${token}` } })
        .catch((error: { code: string }) => error.code),
    ).resolves.toBe('SESSION_EXPIRED');
  });

  it('logout em rota pública só reavalia a tela', async () => {
    const { result, navigator } = await setup();
    await act(async () => {
      await result.current.login(ANA);
    });
    navigator.navigate.mockClear();
    await act(async () => {
      await result.current.logout();
    });
    expect(navigator.navigate).not.toHaveBeenCalled();
    expect(navigator.revalidate).toHaveBeenCalled();
  });

  it('fora do SessionProvider, avisa o erro de montagem', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useSessionFacade())).toThrow(/SessionProvider/);
    error.mockRestore();
  });
});
