/**
 * Ponte entre a camada HTTP (sem React) e o estado de sessão/carrinho.
 * A SPEC-09 conecta o provedor de sessão via `configureSessionBridge`; até lá,
 * não há token e o carrinho de visitante usa um uuid persistido.
 */
import { createUuid } from '@/lib/ids';

export const CART_TOKEN_STORAGE_KEY = 'kurio:cart-token';

export interface SessionBridgeProvider {
  /** Token da sessão atual (null = visitante). */
  getToken(): string | null;
  /** Identificador do carrinho de visitante (sempre enviado). */
  getCartToken(): string;
  /** Sessão expirou/foi revogada durante uma requisição. */
  onExpired(context: { href: string; token: string | null }): void;
}

function readOrCreateCartToken(): string {
  try {
    const stored = localStorage.getItem(CART_TOKEN_STORAGE_KEY);
    if (stored) return stored;
    const token = createUuid();
    localStorage.setItem(CART_TOKEN_STORAGE_KEY, token);
    return token;
  } catch {
    // Storage indisponível: token só da aba atual.
    memoryCartToken ??= createUuid();
    return memoryCartToken;
  }
}

let memoryCartToken: string | null = null;

const defaultProvider: SessionBridgeProvider = {
  getToken: () => null,
  getCartToken: readOrCreateCartToken,
  onExpired: () => {},
};

let provider: SessionBridgeProvider = defaultProvider;
/** Último token já notificado como expirado: N requisições em paralelo → 1 aviso. */
let lastExpiredToken: string | null | undefined;

export function configureSessionBridge(next: Partial<SessionBridgeProvider>): void {
  provider = { ...defaultProvider, ...next };
  lastExpiredToken = undefined;
}

export function resetSessionBridge(): void {
  provider = defaultProvider;
  lastExpiredToken = undefined;
  memoryCartToken = null;
}

export const sessionBridge = {
  getToken: () => provider.getToken(),
  getCartToken: () => provider.getCartToken(),
  /** Notifica a expiração uma única vez por token. */
  notifyExpired(token: string | null): void {
    if (lastExpiredToken === token) return;
    lastExpiredToken = token;
    const { pathname, search, hash } = window.location;
    provider.onExpired({ href: `${pathname}${search}${hash}`, token });
  },
};
