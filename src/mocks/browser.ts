/**
 * Inicialização da camada de mocks no navegador (MSW REST + Socket.IO).
 *
 * Ordem: cenário da URL (`?__scenario=`) → reset pedido pelos testes E2E →
 * banco (storage ou fixtures) → agenda de pagamentos → worker → API de controle.
 */
import { setupWorker } from 'msw/browser';
import { loadDb, persistOnPageExit } from './db/database';
import { processDueOrders, rescheduleOrders } from './db/repositories/orders';
import {
  installMockControl,
  resetMockState,
  resolveMocksReady,
  RESET_ON_BOOT_KEY,
} from './control/api';
import { handlers } from './handlers';
import { setActiveScenario } from './scenario-selection';
import { activateScenario } from './scenarios/runtime';

const SCENARIO_QUERY_PARAM = '__scenario';

/** `?__scenario=slow,favorites-fail`: aplica e remove da URL. */
function applyScenarioFromUrl(): void {
  const url = new URL(window.location.href);
  const value = url.searchParams.get(SCENARIO_QUERY_PARAM);
  if (!value) return;
  setActiveScenario(value);
  url.searchParams.delete(SCENARIO_QUERY_PARAM);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

export async function startMocks(): Promise<void> {
  applyScenarioFromUrl();

  if (localStorage.getItem(RESET_ON_BOOT_KEY)) {
    localStorage.removeItem(RESET_ON_BOOT_KEY);
    resetMockState();
  } else {
    loadDb();
    activateScenario();
  }
  persistOnPageExit();
  // Pagamentos que venceram enquanto a página estava fechada; os demais voltam à agenda.
  processDueOrders();
  rescheduleOrders();

  const worker = setupWorker(...handlers);
  await worker.start({
    onUnhandledRequest: 'bypass',
    quiet: true,
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  });

  installMockControl();
  resolveMocksReady();
}
