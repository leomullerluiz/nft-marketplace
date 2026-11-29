import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { FavoritesResponse, NftSummary } from '@/contracts';
import { withAuthDialog } from '@/lib/auth-href';
import { useSessionUserId } from '../cart/use-cart-scope';
import { toFacadeState, type Facade } from '../shared/view-state';
import { favoritesQueries } from './favorites.queries';
import { favoritesSyncFor } from './favorites-sync';
import { savePendingFavorite, takePendingFavorite } from './pending-favorite';

export interface FavoritesFacade extends Facade<FavoritesResponse> {
  /** Há sessão (visitante só vê corações vazios). */
  isAuthenticated: boolean;
  isFavorite(nftId: string): boolean;
  /**
   * Favorita/desfavorita na hora (otimista). Visitante: guarda a intenção e
   * abre o login sobre a tela atual.
   */
  toggle(nftId: string, nftName: string, summary?: NftSummary): Promise<void>;
  /** NFTs com requisição em andamento. */
  pendingIds: ReadonlySet<string>;
}

const EMPTY: ReadonlySet<string> = new Set();

/** Favoritos do usuário logado, com atualização otimista e rollback. */
export function useFavoritesFacade(): FavoritesFacade {
  const queryClient = useQueryClient();
  const router = useRouter();
  const userId = useSessionUserId();
  const sync = favoritesSyncFor(queryClient);
  const pendingIds = useSyncExternalStore(sync.subscribe, sync.getPending, () => EMPTY);

  const result = useQuery({
    ...favoritesQueries.list(userId ?? 'visitante'),
    enabled: userId !== null,
  });
  const facade = toFacadeState(result, (favorites) => favorites.items.length === 0);
  const ids = userId ? result.data?.nftIds : undefined;

  const toggle = useCallback(
    async (nftId: string, nftName: string, summary?: NftSummary) => {
      if (!userId) {
        savePendingFavorite({ nftId, nftName });
        void router.navigate({ href: withAuthDialog(router.state.location.href, 'entrar') });
        return;
      }
      await sync.toggle({ userId, nftId, nftName, summary });
    },
    [userId, router, sync],
  );

  return {
    ...facade,
    view: userId ? facade.view : 'empty',
    isAuthenticated: userId !== null,
    isFavorite: (nftId) => ids?.includes(nftId) ?? false,
    toggle,
    pendingIds,
  };
}

/**
 * Montado uma vez no layout: ao entrar, aplica o favorito que o visitante
 * clicou antes do login (e anuncia).
 */
export function useApplyPendingFavorite(): void {
  const queryClient = useQueryClient();
  const userId = useSessionUserId();
  useEffect(() => {
    if (!userId) return;
    const pending = takePendingFavorite();
    if (!pending) return;
    void favoritesSyncFor(queryClient).toggle({
      userId,
      nftId: pending.nftId,
      nftName: pending.nftName,
      next: true,
    });
  }, [userId, queryClient]);
}
