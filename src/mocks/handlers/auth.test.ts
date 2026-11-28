import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/services/api';
import { loginAs, setToken } from '@/test/mock-auth';
import { activateScenario } from '../scenarios/runtime';
import { getDb } from '../db/database';

afterEach(() => vi.useRealTimers());

const newUser = { username: 'carla', email: 'carla@kurio.dev', password: 'Kurio@2026' };

describe('POST /auth/register', () => {
  it('cria a conta e já devolve a sessão', async () => {
    const auth = await api.auth.register(newUser);
    expect(auth.user).toMatchObject({
      username: 'carla',
      email: 'carla@kurio.dev',
      displayName: 'carla',
    });
    setToken(auth.session.token);
    await expect(api.auth.session()).resolves.toHaveProperty('user.id', auth.user.id);
  });

  it('a senha fica só como hash no banco', async () => {
    await api.auth.register(newUser);
    expect(JSON.stringify(getDb().users)).not.toContain('Kurio@2026');
  });

  it('e-mail ou usuário já usados → 409 com erro no campo', async () => {
    await expect(api.auth.register({ ...newUser, email: 'ANA@kurio.dev' })).rejects.toMatchObject({
      code: 'EMAIL_TAKEN',
      status: 409,
      fieldErrors: { email: ['Este e-mail já está cadastrado'] },
    });
    await expect(api.auth.register({ ...newUser, username: 'bruno' })).rejects.toMatchObject({
      code: 'USERNAME_TAKEN',
      fieldErrors: { username: ['Este nome de usuário já está em uso'] },
    });
  });

  it('cenário signup-conflict: novo@kurio.dev já existe', async () => {
    activateScenario('signup-conflict');
    await expect(api.auth.register({ ...newUser, email: 'novo@kurio.dev' })).rejects.toMatchObject({
      code: 'EMAIL_TAKEN',
    });
  });

  it('validação do servidor com o mesmo schema do formulário', async () => {
    await expect(api.auth.register({ ...newUser, password: 'fraca' })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      status: 422,
      fieldErrors: {
        password: expect.arrayContaining(['A senha precisa ter ao menos 8 caracteres']),
      },
    });
  });
});

describe('POST /auth/login e sessão', () => {
  it('credenciais fictícias do README funcionam', async () => {
    const { user, session } = await loginAs('ana');
    expect(user).toMatchObject({ id: 'u-ana', displayName: 'Ana Lima' });
    expect(Date.parse(session.expiresAt) - Date.now()).toBeGreaterThan(29 * 60_000);
  });

  it('senha errada e e-mail inexistente dão a mesma resposta', async () => {
    const wrongPassword = await api.auth
      .login({ email: 'ana@kurio.dev', password: 'errada' })
      .catch((e) => e);
    const unknownEmail = await api.auth
      .login({ email: 'ninguem@kurio.dev', password: 'x' })
      .catch((e) => e);
    expect(wrongPassword).toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
    expect(unknownEmail).toMatchObject({
      code: 'INVALID_CREDENTIALS',
      message: wrongPassword.message,
    });
  });

  it('sem token → UNAUTHENTICATED; token desconhecido → SESSION_EXPIRED', async () => {
    await expect(api.auth.session()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    setToken('tok_que_nao_existe_000');
    await expect(api.auth.session()).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  });

  it('cenário session-expired: a sessão vence 10s após o login', async () => {
    activateScenario('session-expired');
    vi.useFakeTimers({ toFake: ['Date'] });
    await loginAs('ana');
    await expect(api.auth.session()).resolves.toBeDefined();
    vi.setSystemTime(Date.now() + 10_001);
    await expect(api.auth.session()).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
    await expect(api.favorites.list()).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  });

  it('logout revoga o token', async () => {
    await loginAs('bruno');
    await api.auth.logout();
    await expect(api.auth.session()).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  });

  it('logout sem sessão não é erro', async () => {
    await expect(api.auth.logout()).resolves.toBeUndefined();
  });
});
