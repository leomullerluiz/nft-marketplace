import { queryOptions } from '@tanstack/react-query';
import { api } from '@/services/api';
import { rootKeys } from '../shared/keys';

export const walletsKeys = {
  all: (userId: string) => [...rootKeys.privateOf(userId), 'wallets'] as const,
  /** Conexão simulada do checkout: some no logout (fica sob `['private', userId]`). */
  connection: (userId: string) => [...rootKeys.privateOf(userId), 'wallet-connection'] as const,
};

export const walletsQueries = {
  list: (userId: string) =>
    queryOptions({
      queryKey: walletsKeys.all(userId),
      queryFn: ({ signal }) => api.wallets.list(signal),
    }),
};
