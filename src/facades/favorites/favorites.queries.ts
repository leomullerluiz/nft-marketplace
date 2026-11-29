import { queryOptions } from '@tanstack/react-query';
import { api } from '@/services/api';
import { rootKeys } from '../shared/keys';

export const favoritesKeys = {
  /** Sob `['private', userId]`: some no logout/troca de usuário. */
  all: (userId: string) => [...rootKeys.privateOf(userId), 'favorites'] as const,
};

export const favoritesQueries = {
  list: (userId: string) =>
    queryOptions({
      queryKey: favoritesKeys.all(userId),
      queryFn: ({ signal }) => api.favorites.list(signal),
    }),
};
