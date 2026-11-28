/**
 * Limpeza ao sair, expirar ou trocar de usuário: nada do usuário anterior pode
 * aparecer para o próximo (eliminatório "exposição de dados entre usuários").
 */
import type { QueryClient } from '@tanstack/react-query';
import { announce } from '@/lib/announce';
import { resetGuestCartToken } from '@/services/http';
import { rootKeys } from '../shared/keys';

/** Rascunhos e tentativas do checkout: `kurio:checkout-draft:<userId>`, `kurio:checkout-attempt:<userId>` (SPEC-17/18). */
export const CHECKOUT_STORAGE_PREFIX = 'kurio:checkout-';

/** Caches por usuário: dados privados, carrinho/cotação e a própria sessão. */
const PRIVATE_ROOTS = [rootKeys.private, rootKeys.cart, rootKeys.session] as const;

type ResetHandler = () => void;
const resetHandlers = new Set<ResetHandler>();

/**
 * Registra o que mais precisa ser zerado junto com a sessão. A SPEC-16 registra
 * `realtime.resetSession()` (desconecta o socket, limpa dedupe/versões e
 * listeners da sessão).
 */
export function onPrivateSessionReset(handler: ResetHandler): () => void {
  resetHandlers.add(handler);
  return () => {
    resetHandlers.delete(handler);
  };
}

/** Remove rascunhos/tentativas de checkout, exceto os de `keepUserId`. */
export function removeCheckoutStorage(keepUserId: string | null): void {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
      for (const key of keys) {
        if (!key?.startsWith(CHECKOUT_STORAGE_PREFIX)) continue;
        if (keepUserId && key.endsWith(`:${keepUserId}`)) continue;
        storage.removeItem(key);
      }
    } catch {
      // Storage indisponível: nada persistido para limpar.
    }
  }
}

export interface ClearPrivateSessionOptions {
  /**
   * Rascunhos de checkout que continuam (expiração: o mesmo usuário volta e
   * recupera o formulário). `null` remove todos (logout).
   */
  keepDraftsOf?: string | null;
  /** Mensagem para leitores de tela (ex.: "Você saiu da sua conta"). */
  announcement?: string;
}

/**
 * 1. Cancela e remove as queries privadas, de carrinho e de sessão (as
 *    públicas ficam: catálogo e detalhe são iguais para todos);
 * 2. avisa os registrados (`onPrivateSessionReset`, ex.: socket);
 * 3. remove rascunhos/tentativas de checkout de outros usuários;
 * 4. gera um novo `X-Cart-Token` de visitante;
 * 5. anuncia, se pedido.
 *
 * Só as raízes privadas são canceladas: cancelar uma query pública na primeira
 * carga a deixaria parada em "carregando".
 */
export function clearPrivateSession(
  queryClient: QueryClient,
  options: ClearPrivateSessionOptions = {},
): void {
  for (const queryKey of PRIVATE_ROOTS) {
    void queryClient.cancelQueries({ queryKey });
    queryClient.removeQueries({ queryKey });
  }
  resetHandlers.forEach((handler) => {
    try {
      handler();
    } catch (error) {
      console.error('[sessão] falha ao reiniciar recurso da sessão', error);
    }
  });
  removeCheckoutStorage(options.keepDraftsOf ?? null);
  resetGuestCartToken();
  if (options.announcement) announce(options.announcement);
}
