import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { delay, http } from 'msw';
import { activateScenario } from '@/mocks/scenarios/runtime';
import { server } from '@/test/msw-server';
import { loginAs } from '@/test/mock-auth';
import { renderHookWithProviders } from '@/test/render';
import { clearPrivateSession } from '../session/clear-private-session';
import { useWalletConnection } from './use-wallet-connection';

async function setup() {
  const auth = await loginAs('ana');
  return renderHookWithProviders(() => useWalletConnection(), {
    session: { token: auth.session.token, user: auth.user },
  });
}

describe('useWalletConnection', () => {
  it('disconnected → connecting → connected', async () => {
    const { result } = await setup();
    expect(result.current.status).toBe('disconnected');
    server.use(
      http.post('*/me/wallets/:id/connect', async () => {
        await delay(50);
        return undefined;
      }),
    );
    let done: Promise<boolean> = Promise.resolve(false);
    act(() => {
      done = result.current.connect('w-ana-primary', 'ethereum');
    });
    await waitFor(() => expect(result.current.status).toBe('connecting'));
    await act(() => done);
    await waitFor(() => expect(result.current.status).toBe('connected'));
    expect(result.current).toMatchObject({
      status: 'connected',
      walletId: 'w-ana-primary',
      network: 'ethereum',
      error: null,
    });
  });

  it('cenário wallet-refused → rejected com erro', async () => {
    activateScenario('wallet-refused');
    const { result } = await setup();
    let ok = true;
    await act(async () => {
      ok = await result.current.connect('w-ana-primary', 'ethereum');
    });
    expect(ok).toBe(false);
    await waitFor(() => expect(result.current.status).toBe('rejected'));
    expect(result.current.error?.code).toBe('WALLET_REJECTED');
  });

  it('disconnect volta a disconnected', async () => {
    const { result } = await setup();
    await act(async () => {
      await result.current.connect('w-ana-primary', 'ethereum');
    });
    await waitFor(() => expect(result.current.status).toBe('connected'));
    await act(() => result.current.disconnect());
    await waitFor(() => expect(result.current.status).toBe('disconnected'));
    expect(result.current.walletId).toBeNull();
  });

  it('logout (limpeza da sessão) reseta a conexão', async () => {
    const { result, queryClient } = await setup();
    await act(async () => {
      await result.current.connect('w-ana-primary', 'ethereum');
    });
    act(() => clearPrivateSession(queryClient));
    await waitFor(() => expect(result.current.status).toBe('disconnected'));
  });
});
