import { http } from 'msw';
import { socketHandler } from '../socket/server';
import { errorResponse } from '../utils/http-error';
import { accountHandlers } from './account.handlers';
import { authHandlers } from './auth.handlers';
import { catalogHandlers } from './catalog.handlers';
import { checkoutHandlers } from './checkout.handlers';
import { controlHandlers } from './control.handlers';
import { apiPath } from './route';

/**
 * Todos os handlers: REST (+ controle) e o servidor Socket.IO simulado.
 * Reutilizados pelo app no navegador, pelo Storybook e pelos testes em Node.
 * O último captura qualquer rota da API não mapeada (404 ROUTE_NOT_FOUND).
 */
export const handlers = [
  ...controlHandlers,
  ...authHandlers,
  ...catalogHandlers,
  ...checkoutHandlers,
  ...accountHandlers,
  socketHandler,
  http.all(apiPath('/*'), () => errorResponse('ROUTE_NOT_FOUND')),
];
