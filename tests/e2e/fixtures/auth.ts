import { expect, type Page } from '@playwright/test';
import type { AuthResponse } from '@/contracts';
import { USERS, type UserKey } from './users';

/** Chave da sessão no navegador (contrato da SPEC-09). */
export const SESSION_STORAGE_KEY = 'kurio:session';
const API_BASE = '/api';

/**
 * Login pela API simulada, sem passar pela tela: rápido para testes cujo foco
 * é outra feature. A requisição sai da página, então passa pelo MSW; a sessão
 * é gravada como o app grava (SPEC-09) e vale a partir do próximo carregamento.
 * Exige a página já aberta no app (MSW ativo).
 */
export async function loginViaApi(page: Page, user: UserKey): Promise<AuthResponse> {
  const { email, password } = USERS[user];
  // Antes do MSW assumir, a requisição iria para o servidor estático (404).
  await page.waitForFunction(() => window.__kurioMocks !== undefined);
  await page.evaluate(() => window.__kurioMocks!.ready);
  const auth = await page.evaluate(
    async ({ url, body }) => {
      const response = await window.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(`Login falhou: HTTP ${response.status}`);
      return (await response.json()) as AuthResponse;
    },
    { url: `${API_BASE}/auth/login`, body: { email, password } },
  );
  await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), {
    key: SESSION_STORAGE_KEY,
    value: { token: auth.session.token, expiresAt: auth.session.expiresAt, userId: auth.user.id },
  });
  return auth;
}

/**
 * Login pela interface (`/entrar`), como o usuário faz. Usado nos testes do
 * próprio fluxo de autenticação; a tela real chega na SPEC-09.
 */
export async function loginViaUi(page: Page, user: UserKey, redirect?: string): Promise<void> {
  const { email, password } = USERS[user];
  const query = redirect ? `?redirect=${encodeURIComponent(redirect)}` : '';
  await page.goto(`/entrar${query}`);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).not.toHaveURL(/\/entrar/);
}
