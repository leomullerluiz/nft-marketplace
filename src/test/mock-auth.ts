/**
 * Login real contra os handlers simulados (credenciais fictícias do README) e
 * token injetado na camada HTTP, como o app fará na SPEC-09.
 */
import { api } from '@/services/api';
import { configureSessionBridge } from '@/services/http';

export const FIXTURE_PASSWORD = 'Kurio@2026';

export async function loginAs(username: 'ana' | 'bruno') {
  const auth = await api.auth.login({ email: `${username}@kurio.dev`, password: FIXTURE_PASSWORD });
  setToken(auth.session.token);
  return auth;
}

export function setToken(token: string | null): void {
  configureSessionBridge({ getToken: () => token });
}
