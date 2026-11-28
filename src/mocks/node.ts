/** Mesmos handlers do navegador, para testes em Node (Vitest). */
import { setupServer } from 'msw/node';
import { handlers } from './handlers';

export function createMockServer() {
  return setupServer(...handlers);
}

export { resetMockState } from './control/api';
