import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ErrorCode, UpsertWalletInput, Wallet, WalletsResponse } from '@/contracts';
import { announce } from '@/lib/announce';
import { notify } from '@/lib/notify';
import { api } from '@/services/api';
import { normalizeError, type AppError } from '@/services/http';
import { useSessionUserId } from '../cart/use-cart-scope';
import { toFacadeState, type Facade } from '../shared/view-state';
import { walletsKeys, walletsQueries } from './wallets.queries';

export interface WalletFormError {
  code: ErrorCode;
  message: string;
  fieldErrors: Partial<Record<string, string>>;
}

export type WalletResult<T> = { ok: true; value: T } | { ok: false; error: WalletFormError };

export interface WalletsFacade extends Facade<WalletsResponse> {
  /** Carteiras existentes, principal primeiro. */
  list: Wallet[];
  savePrimary(input: UpsertWalletInput): Promise<WalletResult<Wallet>>;
  saveSecondary(input: UpsertWalletInput | { sameAsPrimary: true }): Promise<WalletResult<Wallet>>;
  removeSecondary(): Promise<WalletResult<void>>;
  pending: { primary: boolean; secondary: boolean; remove: boolean };
}

function toFormError(error: AppError): WalletFormError {
  const fieldErrors: Partial<Record<string, string>> = {};
  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    if (messages[0]) fieldErrors[field] = messages[0];
  }
  return { code: error.code, message: error.message, fieldErrors };
}

/** Carteiras principal e secundária do usuário (opções no pagamento). */
export function useWalletsFacade(): WalletsFacade {
  const queryClient = useQueryClient();
  const userId = useSessionUserId() ?? 'visitante';
  const queryKey = walletsKeys.all(userId);
  const result = useQuery({ ...walletsQueries.list(userId), enabled: userId !== 'visitante' });

  const patch = (slot: 'primary' | 'secondary', wallet: Wallet | null) =>
    queryClient.setQueryData<WalletsResponse>(queryKey, (old) => ({
      primary: old?.primary ?? null,
      secondary: old?.secondary ?? null,
      [slot]: wallet,
    }));

  const primary = useMutation({
    mutationFn: (input: UpsertWalletInput) => api.wallets.upsertPrimary(input),
  });
  const secondary = useMutation({
    mutationFn: (input: UpsertWalletInput | { sameAsPrimary: true }) =>
      api.wallets.upsertSecondary(input),
  });
  const remove = useMutation({ mutationFn: () => api.wallets.removeSecondary() });

  const run = async <T>(action: () => Promise<T>, success: string): Promise<WalletResult<T>> => {
    try {
      const value = await action();
      notify.success(success);
      announce(success);
      return { ok: true, value };
    } catch (cause) {
      return { ok: false, error: toFormError(normalizeError(cause)) };
    }
  };

  const data = result.data;
  return {
    ...toFacadeState(result),
    list: [data?.primary, data?.secondary].filter((wallet): wallet is Wallet => Boolean(wallet)),
    savePrimary: (input) =>
      run(async () => {
        const wallet = await primary.mutateAsync(input);
        patch('primary', wallet);
        // A secundária "igual à principal" acompanha a principal no servidor.
        void queryClient.invalidateQueries({ queryKey });
        return wallet;
      }, 'Carteira principal salva'),
    saveSecondary: (input) =>
      run(async () => {
        const wallet = await secondary.mutateAsync(input);
        patch('secondary', wallet);
        return wallet;
      }, 'Carteira secundária salva'),
    removeSecondary: () =>
      run(async () => {
        await remove.mutateAsync();
        patch('secondary', null);
      }, 'Carteira secundária removida'),
    pending: {
      primary: primary.isPending,
      secondary: secondary.isPending,
      remove: remove.isPending,
    },
  };
}
