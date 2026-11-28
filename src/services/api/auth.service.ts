import {
  AuthResponseSchema,
  type AuthResponse,
  type LoginInput,
  type RegisterInput,
} from '@/contracts';
import { http, parseResponse } from '../http';

export const authService = {
  register: (input: RegisterInput): Promise<AuthResponse> =>
    http
      .post('/auth/register', input)
      .then((r) => parseResponse(AuthResponseSchema, r.data, 'POST /auth/register')),

  login: (input: LoginInput): Promise<AuthResponse> =>
    http
      .post('/auth/login', input)
      .then((r) => parseResponse(AuthResponseSchema, r.data, 'POST /auth/login')),

  /** Recupera a sessão após refresh (401 se expirada). */
  session: (signal?: AbortSignal): Promise<AuthResponse> =>
    http
      .get('/auth/session', { signal })
      .then((r) => parseResponse(AuthResponseSchema, r.data, 'GET /auth/session')),

  logout: (): Promise<void> => http.post('/auth/logout').then(() => undefined),
};
