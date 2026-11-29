import { queryOptions } from '@tanstack/react-query';
import { api } from '@/services/api';
import { rootKeys } from '../shared/keys';

export const profileKeys = {
  detail: (userId: string) => [...rootKeys.privateOf(userId), 'profile'] as const,
};

export const profileQueries = {
  detail: (userId: string) =>
    queryOptions({
      queryKey: profileKeys.detail(userId),
      queryFn: ({ signal }) => api.profile.get(signal),
    }),
};
