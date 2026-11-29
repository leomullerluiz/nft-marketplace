import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Network } from '@/contracts';
import { api } from '@/services/api';
import { normalizeError, type AppError } from '@/services/http';
import { useSessionUserId } from '../cart/use-cart-scope';
import { walletsKeys } from './wallets.queries';

export type WalletConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'rejected';

interface ConnectionState {
  status: WalletConnectionStatus;
  walletId: string | null;
  network: Network | null;
  error: AppError | null;
}

const INITIAL: ConnectionState = {
  status: 'disconnected',
  walletId: null,
  network: null,
  error: null,
};

export interface WalletConnectionFacade extends ConnectionState {
  connect(walletId: string, network: Network): Promise<boolean>;
  disconnect(): Promise<void>;
}

/**
 * Conexão simulada da carteira no checkout (SPEC-17). Estado da sessão: fica
 * no cache privado (compartilhado entre os passos do checkout) e some no logout.
 */
export function useWalletConnection(): WalletConnectionFacade {
  const queryClient = useQueryClient();
  const userId = useSessionUserId() ?? 'visitante';
  const queryKey = walletsKeys.connection(userId);
  const { data = INITIAL } = useQuery({
    queryKey,
    queryFn: () => INITIAL,
    // Sem busca inicial: uma "busca" atrasada sobrescreveria a conexão recém-feita.
    initialData: INITIAL,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  const set = (state: ConnectionState) => queryClient.setQueryData(queryKey, state);

  return {
    ...data,
    async connect(walletId, network) {
      set({ status: 'connecting', walletId, network, error: null });
      try {
        await api.wallets.connect(walletId, { network });
        set({ status: 'connected', walletId, network, error: null });
        return true;
      } catch (cause) {
        const error = normalizeError(cause);
        set({
          status: error.code === 'WALLET_REJECTED' ? 'rejected' : 'disconnected',
          walletId,
          network,
          error,
        });
        return false;
      }
    },
    async disconnect() {
      const { walletId } = queryClient.getQueryData<ConnectionState>(queryKey) ?? INITIAL;
      if (walletId) await api.wallets.disconnect(walletId).catch(() => undefined);
      set(INITIAL);
    },
  };
}
