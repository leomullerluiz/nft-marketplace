import { act, waitFor } from '@testing-library/react';
import { delay, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import * as notifyModule from '@/lib/notify';
import { listFavorites } from '@/mocks/db/repositories/favorites';
import { activateScenario } from '@/mocks/scenarios/runtime';
import { api } from '@/services/api';
import { loginAs } from '@/test/mock-auth';
import { server } from '@/test/msw-server';
import { renderHookWithProviders } from '@/test/render';
import { PENDING_FAVORITE_KEY } from './pending-favorite';
import { useFavoritesFacade } from './use-favorites-facade';

const SAGE = { id: 'sage-nomad-009', name: 'Sage Nomad #009' };

async function asAna() {
  const auth = await loginAs('ana');
  const utils = await renderHookWithProviders(() => useFavoritesFacade(), {
    session: { token: auth.session.token, user: auth.user },
  });
  await waitFor(() => expect(utils.result.current.view).toBe('success'));
  return utils;
}

describe('useFavoritesFacade', () => {
  it('carrega os favoritos do usuário', async () => {
    const { result } = await asAna();
    expect(result.current.isFavorite('emerald-ape-042')).toBe(true);
    expect(result.current.isFavorite(SAGE.id)).toBe(false);
  });

  it('otimista: muda antes da resposta e permanece após revalidar', async () => {
    let release: () => void = () => {};
    server.use(
      http.put('*/me/favorites/:id', async () => {
        await new Promise<void>((resolve) => (release = resolve));
        return undefined;
      }),
    );
    const { result } = await asAna();
    let done: Promise<void> = Promise.resolve();
    act(() => {
      done = result.current.toggle(SAGE.id, SAGE.name);
    });
    await waitFor(() => expect(result.current.isFavorite(SAGE.id)).toBe(true));
    expect(result.current.pendingIds.has(SAGE.id)).toBe(true);
    release();
    await act(() => done);
    await waitFor(() => expect(result.current.pendingIds.size).toBe(0));
    await waitFor(() => expect(result.current.isFavorite(SAGE.id)).toBe(true));
    expect(listFavorites('u-ana').nftIds).toContain(SAGE.id);
  });

  it('falha (favorites-fail): volta ao estado anterior e oferece tentar de novo', async () => {
    const error = vi.spyOn(notifyModule.notify, 'error');
    const { result } = await asAna();
    activateScenario('favorites-fail');
    await act(() => result.current.toggle(SAGE.id, SAGE.name));
    expect(result.current.isFavorite(SAGE.id)).toBe(false);
    expect(error).toHaveBeenCalledWith(
      'Não foi possível atualizar os favoritos de Sage Nomad #009.',
      expect.objectContaining({ action: expect.objectContaining({ label: 'Tentar novamente' }) }),
    );

    // Servidor de volta: "Tentar novamente" aplica o favorito.
    activateScenario('default');
    await act(async () => {
      error.mock.calls[0]?.[1]?.action?.onClick();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    await waitFor(() => expect(result.current.isFavorite(SAGE.id)).toBe(true));
    error.mockRestore();
  });

  it('cliques rápidos: servidor e cache terminam no estado do último clique', async () => {
    server.use(
      http.put('*/me/favorites/:id', async () => {
        await delay(30);
        return undefined;
      }),
    );
    const add = vi.spyOn(api.favorites, 'add');
    const remove = vi.spyOn(api.favorites, 'remove');
    const { result } = await asAna();
    await act(async () => {
      await Promise.all([
        result.current.toggle(SAGE.id, SAGE.name),
        result.current.toggle(SAGE.id, SAGE.name),
        result.current.toggle(SAGE.id, SAGE.name),
      ]);
    });
    await waitFor(() => expect(result.current.pendingIds.size).toBe(0));
    expect(result.current.isFavorite(SAGE.id)).toBe(true);
    expect(listFavorites('u-ana').nftIds).toContain(SAGE.id);
    // Uma requisição em andamento por vez: no máximo ida e volta, nunca 3 em paralelo.
    expect(add.mock.calls.length + remove.mock.calls.length).toBeLessThanOrEqual(3);
    add.mockRestore();
    remove.mockRestore();
  });

  it('visitante: não chama a API, guarda a intenção e abre o login', async () => {
    const add = vi.spyOn(api.favorites, 'add');
    const { result, router } = await renderHookWithProviders(() => useFavoritesFacade(), {
      route: '/nft/sage-nomad-009',
    });
    await act(() => result.current.toggle(SAGE.id, SAGE.name));
    expect(add).not.toHaveBeenCalled();
    expect(JSON.parse(sessionStorage.getItem(PENDING_FAVORITE_KEY) ?? '{}')).toMatchObject({
      nftId: SAGE.id,
      nftName: SAGE.name,
    });
    await waitFor(() => expect(router.state.location.search).toMatchObject({ auth: 'entrar' }));
    expect(router.state.location.search).toMatchObject({
      auth: 'entrar',
      redirect: '/nft/sage-nomad-009',
    });
    add.mockRestore();
  });
});
