/**
 * Servidor MSW para testes em Node, com os mesmos handlers do app. Ligado no
 * setup do Vitest; testes acrescentam handlers com `server.use(...)`, que são
 * removidos após cada teste.
 */
import { setupServer } from 'msw/node';
import { handlers } from '@/mocks/handlers';

export const server = setupServer(...handlers);

/** URL absoluta da API para handlers de teste (`apiUrl('/nfts')`). */
export const apiUrl = (path: string) => `${location.origin}/api${path}`;
