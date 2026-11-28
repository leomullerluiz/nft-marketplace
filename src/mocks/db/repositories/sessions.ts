import { createUuid } from '@/lib/ids';
import { socketRegistry } from '../../socket/registry';
import { clock } from '../../utils/clock';
import { getDb, mutate } from '../database';
import type { SessionRecord, UserRecord } from '../types';
import { findUserById } from './users';

export type SessionLookup =
  | { status: 'none' }
  | { status: 'expired'; session: SessionRecord }
  | { status: 'valid'; session: SessionRecord; user: UserRecord };

export function createSession(userId: string, ttlMs: number): SessionRecord {
  const session: SessionRecord = {
    token: `tok_${createUuid().replaceAll('-', '')}`,
    userId,
    expiresAt: clock.now() + ttlMs,
    revoked: false,
  };
  return mutate((db) => {
    db.sessions.push(session);
    return session;
  });
}

export function lookupSession(token: string | null): SessionLookup {
  if (!token) return { status: 'none' };
  const session = getDb().sessions.find((s) => s.token === token);
  if (!session) return { status: 'none' };
  const user = findUserById(session.userId);
  if (session.revoked || session.expiresAt <= clock.now() || !user) {
    return { status: 'expired', session };
  }
  return { status: 'valid', session, user };
}

/** Logout: revoga e derruba os sockets abertos com o token. */
export function revokeSession(token: string): void {
  mutate((db) => {
    const session = db.sessions.find((s) => s.token === token);
    if (session) session.revoked = true;
  });
  socketRegistry.closeWhere((connection) => connection.token === token, 4000, 'logout');
}

/** Controle de cenário: expira as sessões de um usuário (ou todas). */
export function expireSessions(userId?: string): number {
  const now = clock.now();
  const expired = mutate((db) => {
    let count = 0;
    for (const session of db.sessions) {
      if (userId && session.userId !== userId) continue;
      if (session.expiresAt > now && !session.revoked) count += 1;
      session.expiresAt = Math.min(session.expiresAt, now);
    }
    return count;
  });
  socketRegistry.closeWhere(
    (c) => c.userId !== null && (!userId || c.userId === userId),
    4001,
    'session-expired',
  );
  return expired;
}

/** Troca de senha: mantém só a sessão atual. */
export function revokeOtherSessions(userId: string, keepToken: string): void {
  mutate((db) => {
    for (const session of db.sessions) {
      if (session.userId === userId && session.token !== keepToken) session.revoked = true;
    }
  });
  socketRegistry.closeWhere((c) => c.userId === userId && c.token !== keepToken, 4000, 'revoked');
}
