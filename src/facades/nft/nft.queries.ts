import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { NftDetail } from '@/contracts';
import { api } from '@/services/api';
import { AppError } from '@/services/http';
import { rootKeys } from '../shared/keys';

export const nftKeys = {
  all: [...rootKeys.public, 'nfts'] as const,
  detail: (id: string) => [...rootKeys.public, 'nfts', 'detail', id] as const,
};

export const nftQueries = {
  detail: (id: string) =>
    queryOptions({
      queryKey: nftKeys.detail(id),
      queryFn: ({ signal }) => api.nfts.getById(id, signal),
      staleTime: 30_000,
    }),
};

/**
 * Para o loader da rota: o NFT, ou `null` se não existir (a rota mostra o 404
 * específico). Outros erros seguem para o componente de erro da rota.
 */
export async function ensureNftDetail(
  queryClient: QueryClient,
  id: string,
): Promise<NftDetail | null> {
  try {
    return await queryClient.ensureQueryData(nftQueries.detail(id));
  } catch (error) {
    if (error instanceof AppError && error.code === 'NFT_NOT_FOUND') return null;
    throw error;
  }
}
