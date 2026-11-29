import type { Loader } from '@storybook/react-vite';
import type { AuthResponse } from '@/contracts';
import { api } from '@/services/api';

/**
 * `parameters.loginAs: 'ana' | 'bruno'`: entra na API simulada antes da story
 * (sessão real, com token). Stories de páginas privadas usam isto.
 */
export const loginLoader: Loader = async (ctx) => {
  const user = ctx.parameters.loginAs as 'ana' | 'bruno' | undefined;
  if (!user) return {};
  // Na primeira story o service worker do MSW pode ainda não controlar a página.
  for (let attempt = 0; attempt < 40 && !navigator.serviceWorker?.controller; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const credentials = { email: `${user}@kurio.dev`, password: 'Kurio@2026' };
  // 404 = a requisição chegou ao servidor do Storybook (MSW ainda assumindo): tenta de novo.
  for (let attempt = 1; ; attempt += 1) {
    try {
      return { auth: await api.auth.login(credentials) };
    } catch (error) {
      if (attempt >= 10 || (error as { status?: number }).status !== 404) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
};

export function getStoryAuth(loaded: Record<string, unknown>): AuthResponse | undefined {
  return loaded.auth as AuthResponse | undefined;
}
