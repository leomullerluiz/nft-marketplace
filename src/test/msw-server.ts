/**
 * Servidor MSW para testes em Node, com os mesmos handlers do app. Ligado no
 * setup do Vitest; testes acrescentam handlers com `server.use(...)`, que são
 * removidos após cada teste. O banco simulado volta às fixtures a cada teste.
 */
import { createMockServer } from '@/mocks/node';

export const server = createMockServer();

/** URL absoluta da API para handlers de teste (`apiUrl('/nfts')`). */
export const apiUrl = (path: string) => `${location.origin}/api${path}`;
