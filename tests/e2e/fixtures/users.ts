/** Credenciais fictícias das fixtures do MSW (as mesmas do README). */
export const USERS = {
  ana: { email: 'ana@kurio.dev', password: 'Kurio@2026', displayName: 'Ana Lima' },
  bruno: { email: 'bruno@kurio.dev', password: 'Kurio@2026', displayName: 'Bruno Costa' },
} as const;

export type UserKey = keyof typeof USERS;
