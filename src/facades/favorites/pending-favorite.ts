/**
 * Visitante que clicou em favoritar: a intenção fica guardada até o login
 * (expira em 10 minutos, para não aplicar um clique esquecido).
 */
export const PENDING_FAVORITE_KEY = 'kurio:pending-favorite';
const TTL_MS = 10 * 60_000;

export interface PendingFavorite {
  nftId: string;
  nftName: string;
}

export function savePendingFavorite(favorite: PendingFavorite): void {
  try {
    sessionStorage.setItem(PENDING_FAVORITE_KEY, JSON.stringify({ ...favorite, at: Date.now() }));
  } catch {
    // Sem storage: o usuário favorita de novo após entrar.
  }
}

/** Lê e remove (só uma tela aplica a intenção). */
export function takePendingFavorite(): PendingFavorite | null {
  try {
    const raw = sessionStorage.getItem(PENDING_FAVORITE_KEY);
    sessionStorage.removeItem(PENDING_FAVORITE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PendingFavorite & { at: number }>;
    if (typeof value.nftId !== 'string' || typeof value.nftName !== 'string') return null;
    if (typeof value.at !== 'number' || Date.now() - value.at > TTL_MS) return null;
    return { nftId: value.nftId, nftName: value.nftName };
  } catch {
    return null;
  }
}
