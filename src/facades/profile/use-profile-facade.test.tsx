import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findUserById } from '@/mocks/db/repositories/users';
import { loginAs } from '@/test/mock-auth';
import { server } from '@/test/msw-server';
import { createTestProviders } from '@/test/providers';
import { SessionRuntimeContext, type SessionRuntime } from '../session/session-context';
import { profileKeys } from './profile.queries';
import { useProfileFacade } from './use-profile-facade';

const updateUser = vi.fn(() => Promise.resolve());

async function setup(user: 'ana' | 'bruno' = 'ana') {
  const auth = await loginAs(user);
  const providers = await createTestProviders({
    session: { token: auth.session.token, user: auth.user },
  });
  const runtime = { controller: { updateUser } } as unknown as SessionRuntime;
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <providers.Wrapper>
        <SessionRuntimeContext.Provider value={runtime}>{children}</SessionRuntimeContext.Provider>
      </providers.Wrapper>
    );
  }
  const utils = renderHook(() => useProfileFacade(), { wrapper: Wrapper });
  await waitFor(() => expect(utils.result.current.view).toBe('success'));
  return { ...utils, queryClient: providers.queryClient };
}

const VALUES = {
  displayName: 'Ana Souza Lima',
  username: 'ana',
  email: 'ana@kurio.dev',
  ensName: 'ana.kurio',
  walletNickname: 'Principal',
};

let createObjectURL: ReturnType<typeof vi.fn>;
let revokeObjectURL: ReturnType<typeof vi.fn>;
beforeEach(() => {
  updateUser.mockClear();
  createObjectURL = vi.fn(() => 'blob:preview-1');
  revokeObjectURL = vi.fn();
  Object.assign(URL, { createObjectURL, revokeObjectURL });
});
afterEach(() => {
  vi.restoreAllMocks();
});

const png = (bytes = 10) => new File([new Uint8Array(bytes)], 'foto.png', { type: 'image/png' });

describe('useProfileFacade', () => {
  it('update grava o perfil no cache e atualiza o usuário da sessão (header)', async () => {
    const { result, queryClient } = await setup();
    let outcome: Awaited<ReturnType<typeof result.current.update>> | undefined;
    await act(async () => {
      outcome = await result.current.update(VALUES);
    });
    expect(outcome).toMatchObject({
      ok: true,
      value: { displayName: 'Ana Souza Lima', version: 2 },
    });
    expect(queryClient.getQueryData(profileKeys.detail('u-ana'))).toMatchObject({
      displayName: 'Ana Souza Lima',
      ensName: 'ana.kurio.eth',
    });
    expect(updateUser).toHaveBeenCalledWith(
      expect.objectContaining({ displayName: 'Ana Souza Lima', username: 'ana' }),
    );
    expect(findUserById('u-ana')?.displayName).toBe('Ana Souza Lima');
  });

  it('USERNAME_TAKEN volta como erro do campo', async () => {
    const { result } = await setup();
    let outcome: Awaited<ReturnType<typeof result.current.update>> | undefined;
    await act(async () => {
      outcome = await result.current.update({ ...VALUES, username: 'bruno' });
    });
    expect(outcome).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: 'USERNAME_TAKEN',
        fieldErrors: { username: 'Este nome de usuário já está em uso' },
      }),
    });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('VERSION_CONFLICT: revalida e avisa para revisar', async () => {
    const { result } = await setup();
    // Outra aba salvou antes.
    await act(() => result.current.update(VALUES));
    server.use(
      http.patch('*/me/profile', () =>
        HttpResponse.json(
          { error: { code: 'VERSION_CONFLICT', message: 'Conflito', retryable: false } },
          { status: 409 },
        ),
      ),
    );
    let outcome: Awaited<ReturnType<typeof result.current.update>> | undefined;
    await act(async () => {
      outcome = await result.current.update(VALUES);
    });
    expect(outcome).toMatchObject({
      ok: false,
      error: {
        code: 'VERSION_CONFLICT',
        message: 'Seu perfil foi alterado em outra aba. Revise e salve novamente.',
      },
    });
  });

  it('avatar: preview imediato; sucesso grava a imagem salva e libera o objectURL', async () => {
    let release: () => void = () => {};
    server.use(
      // No jsdom o arquivo se perde no multipart (ver services.test): o upload real é coberto no E2E.
      http.put('*/me/avatar', async () => {
        await new Promise<void>((resolve) => (release = resolve));
        return HttpResponse.json({ avatarUrl: 'data:image/png;base64,AAAA' });
      }),
    );
    const { result } = await setup();
    let done: Promise<void> = Promise.resolve();
    act(() => {
      done = result.current.uploadAvatar(png());
    });
    await waitFor(() => expect(result.current.avatarUrl).toBe('blob:preview-1'));
    expect(result.current.pending.avatar).toBe(true);
    release();
    await act(() => done);
    await waitFor(() => expect(result.current.avatarUrl).toMatch(/^data:image\/png/));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
    expect(updateUser).toHaveBeenCalledWith({ avatarUrl: result.current.avatarUrl });
  });

  it('avatar com falha: volta à imagem anterior, mostra o erro e revoga o objectURL', async () => {
    server.use(
      http.put('*/me/avatar', () =>
        HttpResponse.json(
          { error: { code: 'INTERNAL_ERROR', message: 'x', retryable: false } },
          { status: 500 },
        ),
      ),
    );
    const { result } = await setup();
    const before = result.current.avatarUrl;
    await act(() => result.current.uploadAvatar(png()));
    expect(result.current.avatarUrl).toBe(before);
    expect(result.current.avatarError).toBe('Não foi possível enviar a imagem. Tente novamente.');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
  });

  it('avatar inválido no cliente não chega à API', async () => {
    const { result } = await setup();
    await act(() => result.current.uploadAvatar(new File(['gif'], 'x.gif', { type: 'image/gif' })));
    expect(result.current.avatarError).toBe('Use uma imagem PNG, JPG ou WebP');
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('remover avatar volta às iniciais', async () => {
    server.use(
      http.put('*/me/avatar', () => HttpResponse.json({ avatarUrl: 'data:image/png;base64,AAAA' })),
    );
    const { result } = await setup();
    await act(() => result.current.uploadAvatar(png()));
    await act(() => result.current.removeAvatar());
    expect(result.current.avatarUrl).toBeNull();
  });

  it('changePassword com senha atual errada → CURRENT_PASSWORD_INVALID no campo', async () => {
    const { result } = await setup();
    let outcome: Awaited<ReturnType<typeof result.current.changePassword>> | undefined;
    await act(async () => {
      outcome = await result.current.changePassword({
        currentPassword: 'errada',
        newPassword: 'Nova@2026x',
      });
    });
    expect(outcome).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: 'CURRENT_PASSWORD_INVALID',
        fieldErrors: { currentPassword: 'A senha atual está incorreta' },
      }),
    });
  });

  it('changePassword válido', async () => {
    const { result } = await setup();
    let outcome: Awaited<ReturnType<typeof result.current.changePassword>> | undefined;
    await act(async () => {
      outcome = await result.current.changePassword({
        currentPassword: 'Kurio@2026',
        newPassword: 'Nova@2026x',
      });
    });
    expect(outcome).toEqual({ ok: true, value: undefined });
  });
});
