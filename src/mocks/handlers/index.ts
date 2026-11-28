import { healthHandlers } from './health.handlers';

/**
 * Todos os handlers REST (e, na SPEC-06/16, o servidor Socket.IO simulado).
 * Reutilizados pelo app no navegador, pelo Storybook e pelos testes em Node.
 */
export const handlers = [...healthHandlers];
