import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { loginAs } from '@/test/mock-auth';
import { renderHookWithProviders } from '@/test/render';
import { useWalletsFacade } from './use-wallets-facade';
import { walletsKeys } from './wallets.queries';

const ADDRESS = '0x1111111111111111111111111111111111111111';
const PRIMARY = {
  label: 'Minha',
  provider: 'metamask',
  network: 'ethereum',
  address: ADDRESS,
} as const;

async function setup(user: 'ana' | 'bruno') {
  const auth = await loginAs(user);
  const utils = await renderHookWithProviders(() => useWalletsFacade(), {
    session: { token: auth.session.token, user: auth.user },
  });
  await waitFor(() => expect(utils.result.current.view).toBe('success'));
  return utils;
}

describe('useWalletsFacade', () => {
  it('bruno sem carteiras; salvar a principal atualiza o cache', async () => {
    const { result, queryClient } = await setup('bruno');
    expect(result.current.list).toEqual([]);
    let outcome: Awaited<ReturnType<typeof result.current.savePrimary>> | undefined;
    await act(async () => {
      outcome = await result.current.savePrimary(PRIMARY);
    });
    expect(outcome).toMatchObject({ ok: true, value: { slot: 'primary', address: ADDRESS } });
    expect(queryClient.getQueryData(walletsKeys.all('u-bruno'))).toMatchObject({
      primary: { label: 'Minha' },
    });
    await waitFor(() => expect(result.current.list).toHaveLength(1));
  });

  it('"igual à principal" copia os dados; remover volta ao vazio', async () => {
    const { result } = await setup('bruno');
    await act(() => result.current.savePrimary(PRIMARY));
    let outcome: Awaited<ReturnType<typeof result.current.saveSecondary>> | undefined;
    await act(async () => {
      outcome = await result.current.saveSecondary({ sameAsPrimary: true });
    });
    expect(outcome).toMatchObject({
      ok: true,
      value: { slot: 'secondary', address: ADDRESS, sameAsPrimary: true },
    });
    await act(() => result.current.removeSecondary());
    expect(result.current.data?.secondary).toBeNull();
  });

  it('422 da API vira erro do campo (endereço igual ao da principal)', async () => {
    const { result } = await setup('bruno');
    await act(() => result.current.savePrimary(PRIMARY));
    let outcome: Awaited<ReturnType<typeof result.current.saveSecondary>> | undefined;
    await act(async () => {
      outcome = await result.current.saveSecondary({ ...PRIMARY, label: 'Outra' });
    });
    expect(outcome).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: 'VALIDATION_ERROR',
        fieldErrors: {
          address: 'Este é o endereço da principal; marque "Igual à carteira principal"',
        },
      }),
    });
  });

  it('ana: principal e secundária na ordem', async () => {
    const { result } = await setup('ana');
    expect(result.current.list.map((wallet) => wallet.slot)).toEqual(['primary', 'secondary']);
  });
});
