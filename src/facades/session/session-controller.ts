/**
 * Orquestra a sessão: login, cadastro, logout, recuperação após refresh,
 * expiração (proativa e por 401), sincronização entre abas e limpeza de dados
 * privados. Não conhece React nem o router: navega por um `SessionNavigator`.
 */
import type { QueryClient } from '@tanstack/react-query';
import type { AuthResponse, ErrorCode, LoginInput, RegisterInput, User } from '@/contracts';
import { notify } from '@/lib/notify';
import { safeRedirect } from '@/lib/safe-redirect';
import { api } from '@/services/api';
import {
  configureSessionBridge,
  normalizeError,
  resetGuestCartToken,
  sessionBridge,
  type AppError,
} from '@/services/http';
import { cartKeys, cartQueries, currentCartScope } from '../cart/cart.queries';
import { clearPrivateSession, removeCheckoutStorage } from './clear-private-session';
import { sessionQueries } from './session.queries';
import { SESSION_STORAGE_KEY, parseStoredSession, type StoredSession } from './session-storage';
import type { SessionState, SessionStore } from './session-store';

export const SIGNED_OUT_MESSAGE = 'Você saiu da sua conta';
export const SESSION_EXPIRED_TOAST_ID = 'session-expired';

export type AuthDialogTab = 'entrar' | 'cadastro';

/** O que o controller precisa do router (implementado em `src/app`). */
export interface SessionNavigator {
  /** Caminho atual (sem `?auth=`/`?redirect=` do diálogo). */
  currentHref(): string;
  /** A tela atual exige sessão (rotas sob `_auth`). */
  isPrivateRoute(): boolean;
  /** Atualiza a sessão vista pelos guards (síncrono). */
  setSession(state: SessionState): void;
  /** Reavalia guards e loaders da tela atual. */
  revalidate(): Promise<void>;
  navigate(href: string): Promise<void>;
  /** Abre o diálogo de login sobre a tela atual (`?auth=entrar`). */
  openAuthDialog(tab: AuthDialogTab): Promise<void>;
}

/** Erro pronto para o formulário: mensagem geral e erros por campo. */
export interface SessionError {
  code: ErrorCode;
  message: string;
  fieldErrors: Partial<Record<string, string>>;
}

export type SessionResult = { ok: true; user: User } | { ok: false; error: SessionError };

export interface AuthOptions {
  /** Para onde ir após entrar (só caminhos internos). */
  returnTo?: string;
}

export interface SessionController {
  /** Liga ponte HTTP, timer e eventos da janela; devolve a função de desligar. */
  start(): () => void;
  /** Recupera a sessão salva (uma vez por controller). */
  bootstrap(): Promise<void>;
  login(input: LoginInput, options?: AuthOptions): Promise<SessionResult>;
  register(input: RegisterInput, options?: AuthOptions): Promise<SessionResult>;
  logout(): Promise<void>;
  /** Sessão inválida (timer, 401 ou outra aba). */
  handleExpired(token?: string | null): Promise<void>;
  /** `storage` em `kurio:session` vindo de outra aba. */
  handleStorageChange(newValue: string | null): Promise<void>;
  /** Perfil salvo: atualiza o usuário da sessão (header) sem novo login. */
  updateUser(patch: Partial<User>): Promise<void>;
}

export interface SessionControllerDeps {
  store: SessionStore;
  queryClient: QueryClient;
  navigator: SessionNavigator;
}

function toSessionError(error: AppError): SessionError {
  const fieldErrors: Partial<Record<string, string>> = {};
  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    if (messages[0]) fieldErrors[field] = messages[0];
  }
  return { code: error.code, message: error.message, fieldErrors };
}

export function createSessionController({
  store,
  queryClient,
  navigator,
}: SessionControllerDeps): SessionController {
  let bootstrapping: Promise<void> | null = null;
  let loggingOut = false;

  /** Valida um token salvo (bootstrap/outra aba) e autentica com o usuário do servidor. */
  async function adopt(stored: StoredSession, fresh: boolean): Promise<void> {
    if (Date.parse(stored.expiresAt) <= Date.now()) {
      store.setAnonymous();
      return;
    }
    try {
      const options = sessionQueries.current(stored.userId, stored.token);
      const auth = fresh
        ? await queryClient.fetchQuery({ ...options, staleTime: 0 })
        : await queryClient.ensureQueryData(options);
      store.authenticate(auth);
    } catch (error) {
      // 401: sessão expirada/revogada → visitante. Rede/5xx: segue como
      // visitante nesta carga, sem apagar a sessão (o próximo refresh tenta de novo).
      store.setAnonymous({ keepStorage: !normalizeError(error).isAuth() });
    }
  }

  /**
   * Itens do carrinho de visitante antes de entrar. Sempre consulta o servidor
   * (em paralelo ao login): o cache pode estar desatualizado (outra aba).
   */
  async function guestCartItems(): Promise<number> {
    try {
      const cart = await queryClient.fetchQuery(cartQueries.detail(currentCartScope(null)));
      return cart.itemCount;
    } catch {
      return 0;
    }
  }

  /** Junta o carrinho de visitante ao do usuário e descarta o token de visitante. */
  async function mergeGuestCart(userId: string, guestCartToken: string): Promise<void> {
    try {
      const cart = await api.cart.merge({ guestCartToken });
      queryClient.setQueryData(cartKeys.detail(`user:${userId}`), cart);
      if (cart.items.some((item) => item.issues.length > 0)) {
        // SPEC-13 detalha cada pendência no carrinho.
        notify.warning('Revise o carrinho: alguns itens mudaram ao juntar com o da sua conta.');
      }
    } catch {
      notify.warning('Não foi possível trazer os itens do carrinho de visitante.');
      return;
    }
    queryClient.removeQueries({ queryKey: cartKeys.detail(`guest:${guestCartToken}`) });
    resetGuestCartToken();
  }

  async function authenticateWith(
    request: () => Promise<AuthResponse>,
    options: AuthOptions,
    successMessage: string,
  ): Promise<SessionResult> {
    const previous = store.getState();
    const guestCartToken = sessionBridge.getCartToken();
    const [result, guestItems] = await Promise.all([
      request().then(
        (auth) => ({ ok: true as const, auth }),
        (error: unknown) => ({ ok: false as const, error: normalizeError(error) }),
      ),
      guestCartItems(),
    ]);
    if (!result.ok) return { ok: false, error: toSessionError(result.error) };

    const { auth } = result;
    // Outra pessoa entrando após a expiração: nada da anterior pode sobrar.
    if (previous.status === 'expired' && previous.previousUserId !== auth.user.id) {
      clearPrivateSession(queryClient, { keepDraftsOf: auth.user.id });
    } else {
      removeCheckoutStorage(auth.user.id);
    }

    store.authenticate(auth);
    notify.dismiss(SESSION_EXPIRED_TOAST_ID);
    if (guestItems > 0) await mergeGuestCart(auth.user.id, guestCartToken);

    const fallback = previous.status === 'expired' ? previous.returnTo : '/';
    await navigator.navigate(safeRedirect(options.returnTo ?? fallback));
    notify.success(successMessage);
    return { ok: true, user: auth.user };
  }

  /** Sessão encerrada em outra aba: sai aqui também, sem chamar a API. */
  async function signOutLocally(): Promise<void> {
    const wasPrivate = navigator.isPrivateRoute();
    store.setAnonymous();
    if (wasPrivate) await navigator.navigate('/');
    else await navigator.revalidate();
    clearPrivateSession(queryClient, { announcement: SIGNED_OUT_MESSAGE });
  }

  const controller: SessionController = {
    start() {
      const unsubscribe = store.subscribe(() => navigator.setSession(store.getState()));
      navigator.setSession(store.getState());

      configureSessionBridge({
        getToken: () => store.getToken(),
        onExpired: ({ token }) => void controller.handleExpired(token),
      });
      store.setExpiryHandler(() => void controller.handleExpired());

      const onStorage = (event: StorageEvent) => {
        // `key === null`: `localStorage.clear()` em outra aba.
        if (event.key !== SESSION_STORAGE_KEY && event.key !== null) return;
        void controller.handleStorageChange(event.newValue);
      };
      // Timers atrasam em aba em segundo plano: ao voltar, confere a validade.
      const onVisibility = () => {
        if (document.visibilityState === 'visible' && store.isPastExpiry()) {
          void controller.handleExpired();
        }
      };
      window.addEventListener('storage', onStorage);
      document.addEventListener('visibilitychange', onVisibility);

      if (store.getState().status === 'unknown') void controller.bootstrap();

      return () => {
        unsubscribe();
        store.setExpiryHandler(null);
        configureSessionBridge({});
        window.removeEventListener('storage', onStorage);
        document.removeEventListener('visibilitychange', onVisibility);
      };
    },

    bootstrap() {
      bootstrapping ??= (async () => {
        if (store.getState().status !== 'unknown') return;
        const stored = store.beginBootstrap();
        if (!stored) store.setAnonymous();
        else await adopt(stored, false);
      })();
      return bootstrapping;
    },

    login(input, options = {}) {
      return authenticateWith(() => api.auth.login(input), options, 'Login realizado');
    },

    register(input, options = {}) {
      return authenticateWith(() => api.auth.register(input), options, 'Conta criada');
    },

    async logout() {
      if (store.getState().status !== 'authenticated') return;
      loggingOut = true;
      try {
        // Revoga no servidor (best effort: sair localmente nunca falha).
        await api.auth.logout().catch(() => undefined);
        const wasPrivate = navigator.isPrivateRoute();
        store.setAnonymous();
        if (wasPrivate) await navigator.navigate('/');
        else await navigator.revalidate();
        clearPrivateSession(queryClient, { announcement: SIGNED_OUT_MESSAGE });
      } finally {
        loggingOut = false;
      }
    },

    async handleExpired(token) {
      if (loggingOut) return;
      // 401 de uma requisição feita com um token que já não é o atual: ignora.
      if (token !== undefined && token !== store.getToken()) return;
      const wasPrivate = navigator.isPrivateRoute();
      const previousUserId = store.expire(navigator.currentHref());
      if (!previousUserId) return;
      // Rota privada: o guard leva a `/entrar?redirect=…&motivo=sessao-expirada`.
      await navigator.revalidate();
      clearPrivateSession(queryClient, { keepDraftsOf: previousUserId });
      if (!wasPrivate) {
        notify.warning('Sua sessão expirou', {
          id: SESSION_EXPIRED_TOAST_ID,
          description: 'Entre novamente para usar sua conta.',
          action: { label: 'Entrar', onClick: () => void navigator.openAuthDialog('entrar') },
        });
      }
    },

    async updateUser(patch) {
      store.updateUser(patch);
      await navigator.revalidate();
    },

    async handleStorageChange(newValue) {
      const next = parseStoredSession(newValue);
      if (next?.token === store.getToken()) return;
      const state = store.getState();
      if (!next) {
        if (state.status === 'authenticated') await signOutLocally();
        return;
      }
      const currentUserId =
        state.status === 'authenticated'
          ? state.user.id
          : state.status === 'expired'
            ? state.previousUserId
            : null;
      if (currentUserId && currentUserId !== next.userId) {
        clearPrivateSession(queryClient, { keepDraftsOf: next.userId });
      }
      await adopt(next, true);
      await navigator.revalidate();
    },
  };

  return controller;
}
