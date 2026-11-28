/**
 * Ponte entre a camada HTTP (sem React) e o estado de sessão/carrinho.
 * O `SessionController` (SPEC-09) conecta o token e a expiração via
 * `configureSessionBridge`; sem ele, não há token. O carrinho de visitante usa
 * um uuid persistido, renovado no logout e após juntar o carrinho no login.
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

/**
 * Novo carrinho de visitante: o carrinho anterior (já juntado ao do usuário ou
 * de quem saiu) não aparece para a próxima pessoa no mesmo navegador.
 */
export function resetGuestCartToken(): string {
  const token = createUuid();
  try {
    localStorage.setItem(CART_TOKEN_STORAGE_KEY, token);
    memoryCartToken = null;
  } catch {
    memoryCartToken = token;
  }
  return token;
}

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
