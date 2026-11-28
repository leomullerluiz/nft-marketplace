/**
 * Sessão persistida no navegador: `localStorage['kurio:session']`.
 * Só token, validade e id do usuário; senha e dados do perfil nunca vão para o
 * storage.
 *
 * Trade-off: token em `localStorage` é legível por JS (risco em caso de XSS).
 * Com backend real, o recomendado é cookie `httpOnly` + `SameSite`; o MSW não
 * emula esse tipo de cookie de forma realista, por isso o token fica aqui.
 */
import { z } from 'zod';
import { IdSchema, IsoDateSchema } from '@/contracts';

export const SESSION_STORAGE_KEY = 'kurio:session';

export const StoredSessionSchema = z.object({
  token: z.string().min(16),
  expiresAt: IsoDateSchema,
  userId: IdSchema,
});
export type StoredSession = z.infer<typeof StoredSessionSchema>;

/** Valor cru do storage (ou de um `StorageEvent`) → sessão válida ou `null`. */
export function parseStoredSession(raw: string | null | undefined): StoredSession | null {
  if (!raw) return null;
  try {
    const result = StoredSessionSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function readStoredSession(): StoredSession | null {
  try {
    return parseStoredSession(localStorage.getItem(SESSION_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeStoredSession(session: StoredSession): void {
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage indisponível (modo privado restrito): a sessão vale só nesta aba.
  }
}

export function clearStoredSession(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Nada a limpar.
  }
}
