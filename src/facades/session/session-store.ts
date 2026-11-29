/**
 * Estado da sessão no cliente (sem React): máquina de estados + persistência +
 * timer de expiração proativa. O `SessionController` decide as reações
 * (limpar cache, redirecionar, avisar); aqui só ficam as transições.
 *
 *   unknown ──bootstrap──▶ anonymous | authenticated
 *   anonymous ──login──▶ authenticated ──expire──▶ expired ──login──▶ authenticated
 *   authenticated ──logout──▶ anonymous
 */
import type { AuthResponse, User } from '@/contracts';
import {
  clearStoredSession,
  readStoredSession,
  writeStoredSession,
  type StoredSession,
} from './session-storage';

export type SessionState =
  | { status: 'unknown' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: User; expiresAt: string }
  | { status: 'expired'; previousUserId: string; returnTo: string };

/** `setTimeout` aceita no máximo ~24,8 dias; acima disso o timer é reagendado. */
const MAX_TIMEOUT_MS = 2_147_483_647;

export interface SessionStore {
  getState(): SessionState;
  /** Token enviado em `Authorization` (também durante o bootstrap). */
  getToken(): string | null;
  subscribe(listener: () => void): () => void;
  /** Lê o storage para o bootstrap: o token passa a ir nas requisições. */
  beginBootstrap(): StoredSession | null;
  authenticate(auth: AuthResponse): void;
  /** Visitante. `keepStorage`: falha de rede no bootstrap não apaga a sessão salva. */
  setAnonymous(options?: { keepStorage?: boolean }): void;
  /** Dados do usuário mudaram (perfil salvo): mesmo token e validade. */
  updateUser(patch: Partial<User>): void;
  /** Só a partir de `authenticated`; devolve o id do usuário que expirou. */
  expire(returnTo: string): string | null;
  /** `expiresAt` já passou (timer atrasado em aba em segundo plano). */
  isPastExpiry(): boolean;
  /** Callback do timer de expiração proativa. */
  setExpiryHandler(handler: (() => void) | null): void;
  dispose(): void;
}

/**
 * `initial`/`initialToken` só para Storybook e testes que começam já em um
 * estado (o app começa em `unknown` e passa pelo bootstrap).
 */
export function createSessionStore(
  initial: SessionState = { status: 'unknown' },
  initialToken: string | null = null,
): SessionStore {
  let state: SessionState = initial;
  let token: string | null = initialToken;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let expiryHandler: (() => void) | null = null;
  const listeners = new Set<() => void>();

  function set(next: SessionState, nextToken: string | null) {
    state = next;
    token = nextToken;
    listeners.forEach((listener) => listener());
  }

  function clearTimer() {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }

  function schedule(expiresAt: string) {
    clearTimer();
    const remaining = Date.parse(expiresAt) - Date.now();
    timer = setTimeout(
      () => {
        timer = undefined;
        if (state.status !== 'authenticated') return;
        if (Date.parse(state.expiresAt) > Date.now()) schedule(state.expiresAt);
        else expiryHandler?.();
      },
      Math.min(Math.max(remaining, 0), MAX_TIMEOUT_MS),
    );
  }

  return {
    getState: () => state,
    getToken: () => token,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    beginBootstrap() {
      const stored = readStoredSession();
      token = stored?.token ?? null;
      return stored;
    },
    authenticate(auth) {
      writeStoredSession({
        token: auth.session.token,
        expiresAt: auth.session.expiresAt,
        userId: auth.user.id,
      });
      set(
        { status: 'authenticated', user: auth.user, expiresAt: auth.session.expiresAt },
        auth.session.token,
      );
      schedule(auth.session.expiresAt);
    },
    setAnonymous(options = {}) {
      clearTimer();
      if (!options.keepStorage) clearStoredSession();
      set({ status: 'anonymous' }, null);
    },
    updateUser(patch) {
      if (state.status !== 'authenticated') return;
      set({ ...state, user: { ...state.user, ...patch } }, token);
    },
    expire(returnTo) {
      if (state.status !== 'authenticated') return null;
      const previousUserId = state.user.id;
      clearTimer();
      clearStoredSession();
      set({ status: 'expired', previousUserId, returnTo }, null);
      return previousUserId;
    },
    isPastExpiry: () =>
      state.status === 'authenticated' && Date.parse(state.expiresAt) <= Date.now(),
    setExpiryHandler(handler) {
      expiryHandler = handler;
    },
    dispose() {
      clearTimer();
      listeners.clear();
      expiryHandler = null;
    },
  };
}
