import type { FavoritesResponse } from '@/contracts';
import { MockHttpError } from '../../utils/http-error';
import { getDb, mutate } from '../database';
import { getNft, toSummary } from './catalog';

export function listFavorites(userId: string): FavoritesResponse {
  const nftIds = getDb().favorites[userId] ?? [];
  return {
    nftIds,
    items: nftIds.flatMap((id) => {
      const nft = getNft(id);
      return nft ? [toSummary(nft)] : [];
    }),
  };
}

/** Idempotente: favoritar duas vezes não duplica. */
export function addFavorite(userId: string, nftId: string): void {
  const nft = getNft(nftId);
  if (!nft) throw new MockHttpError('NFT_NOT_FOUND');
  mutate((db) => {
    const list = (db.favorites[userId] ??= []);
    if (!list.includes(nft.id)) list.push(nft.id);
  });
}

/** Idempotente: remover o que não está favoritado não é erro. */
export function removeFavorite(userId: string, nftId: string): void {
  mutate((db) => {
    db.favorites[userId] = (db.favorites[userId] ?? []).filter((id) => id !== nftId);
  });
}
