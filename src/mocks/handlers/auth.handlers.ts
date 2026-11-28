import { LoginInputSchema, RegisterInputSchema, type AuthResponse } from '@/contracts';
import { createSession, lookupSession, revokeSession } from '../db/repositories/sessions';
import { findUserByEmail, findUserByUsername, insertUser, toUser } from '../db/repositories/users';
import { nextSequence } from '../db/database';
import { hashPassword, verifyPassword } from '../db/services/password';
import type { SessionRecord, UserRecord } from '../db/types';
import { currentScenario } from '../scenarios/runtime';
import { clock } from '../utils/clock';
import { MockHttpError } from '../utils/http-error';
import { noContent, ok, route } from './route';

function authResponse(user: UserRecord, session: SessionRecord): AuthResponse {
  return {
    user: toUser(user),
    session: { token: session.token, expiresAt: new Date(session.expiresAt).toISOString() },
  };
}

export const authHandlers = [
  route('post', '/auth/register', async (ctx) => {
    const input = await ctx.body(RegisterInputSchema);
    if (findUserByEmail(input.email)) {
      throw new MockHttpError('EMAIL_TAKEN', {
        fieldErrors: { email: ['Este e-mail já está cadastrado'] },
      });
    }
    if (findUserByUsername(input.username)) {
      throw new MockHttpError('USERNAME_TAKEN', {
        fieldErrors: { username: ['Este nome de usuário já está em uso'] },
      });
    }
    const user = insertUser({
      id: `u-${nextSequence()}`,
      username: input.username,
      displayName: input.displayName ?? input.username,
      email: input.email,
      password: await hashPassword(input.password),
      avatarUrl: null,
      ensName: null,
      walletNickname: null,
      profileVersion: 1,
      updatedAt: clock.iso(),
    });
    const session = createSession(user.id, currentScenario().sessionTtlMs);
    return ok(authResponse(user, session), { status: 201 });
  }),

  route('post', '/auth/login', async (ctx) => {
    const input = await ctx.body(LoginInputSchema);
    const user = findUserByEmail(input.email);
    // Mesma resposta para e-mail inexistente e senha errada (não revela contas).
    if (!user || !(await verifyPassword(input.password, user.password))) {
      throw new MockHttpError('INVALID_CREDENTIALS');
    }
    const session = createSession(user.id, currentScenario().sessionTtlMs);
    return ok(authResponse(user, session));
  }),

  route('get', '/auth/session', (ctx) => {
    const lookup = lookupSession(ctx.token);
    if (lookup.status === 'valid') return ok(authResponse(lookup.user, lookup.session));
    throw new MockHttpError(ctx.token ? 'SESSION_EXPIRED' : 'UNAUTHENTICATED');
  }),

  route('post', '/auth/logout', (ctx) => {
    if (ctx.token) revokeSession(ctx.token);
    return noContent();
  }),
];
