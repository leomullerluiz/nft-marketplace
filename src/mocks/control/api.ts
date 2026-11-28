/**
 * API de controle dos mocks: `window.__kurioMocks` (testes E2E, painel) e
 * `POST /api/__mocks/*`. Toda ação altera o banco simulado e/ou emite pelo
 * servidor Socket.IO do MSW; nada toca o cache do React Query nem a UI.
 */
import type { EditionId, NftUpdatedEvent, OrderUpdatedEvent, RealtimeEvent } from '@/contracts';
import type { EthString } from '@/lib/eth';
import { createUuid } from '@/lib/ids';
import { DB_STORAGE_KEY, persistNow, resetDb, snapshotDb } from '../db/database';
import { getNft, updateNft } from '../db/repositories/catalog';
import {
  clearOrderTimers,
  findOrder,
  processDueOrders,
  resolveOrder,
} from '../db/repositories/orders';
import { expireSessions } from '../db/repositories/sessions';
import type { MockDb } from '../db/types';
import { MOCK_SCENARIO_STORAGE_KEY, setActiveScenario } from '../scenario-selection';
import {
  activateScenario,
  currentScenario,
  getRequestLog,
  resetRuntime,
  type RequestLogEntry,
} from '../scenarios/runtime';
import { SCENARIO_NAMES } from '../scenarios/registry';
import { clearEventLog, deliver, getEventLog, lastEvent } from '../socket/broadcaster';
import { socketRegistry, socketState } from '../socket/registry';
import { clock } from '../utils/clock';

export const RESET_ON_BOOT_KEY = 'kurio:mock-reset-on-boot';

export interface MockState extends MockDb {
  requestLog: RequestLogEntry[];
  events: RealtimeEvent[];
  activeScenario: string[];
  socket: { connections: number; offline: boolean };
}

export interface KurioMocks {
  readonly scenarios: string[];
  ready: Promise<void>;
  reset(scenario?: string | string[]): Promise<void>;
  setScenario(name: string | string[]): string[];
  getState(): MockState;
  nft: {
    update(
      id: string,
      patch: { price?: EthString; editions?: Array<{ id: EditionId; available: number }> },
    ): void;
  };
  orders: {
    resolve(orderId: string, outcome: 'confirmed' | 'rejected', reason?: string): void;
    /** Resolve os pagamentos vencidos na agenda (útil com relógio controlado). */
    processDue(): number;
  };
  session: { expire(userId?: string): number };
  socket: {
    drop(): number;
    setOffline(offline: boolean): void;
    /** Reenvia o último evento com o MESMO id (duplicata). */
    replayLast(type?: RealtimeEvent['type']): boolean;
    /** Emite um evento com versão anterior à atual (evento antigo). */
    emitStale(resourceId: string): boolean;
  };
}

/** Limpa o estado da aplicação (`kurio:*`), preservando a escolha de cenário. */
function clearAppStorage(): void {
  try {
    const keep = new Set([MOCK_SCENARIO_STORAGE_KEY, DB_STORAGE_KEY]);
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('kurio:') && !keep.has(key)) localStorage.removeItem(key);
    }
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('kurio:')) sessionStorage.removeItem(key);
    }
  } catch {
    // Storage indisponível.
  }
}

/** Volta integralmente ao estado inicial (fixtures + cenário). */
export function resetMockState(scenario?: string | string[]): void {
  clearOrderTimers();
  socketRegistry.clear();
  clearEventLog();
  resetRuntime();
  if (scenario !== undefined) setActiveScenario(scenario);
  resetDb();
  clearAppStorage();
  activateScenario();
  persistNow();
}

function staleEvent(resourceId: string): RealtimeEvent | null {
  const nft = getNft(resourceId);
  if (nft) {
    const previous = lastEvent('nft.updated');
    const event: NftUpdatedEvent = {
      id: createUuid(),
      type: 'nft.updated',
      resource: { type: 'nft', id: nft.id },
      version: Math.max(1, nft.version - 1),
      occurredAt: clock.iso(-60_000),
      audience: { scope: 'public' },
      data: {
        price:
          previous?.type === 'nft.updated' && previous.resource.id === nft.id
            ? previous.data.previousPrice
            : nft.price,
        previousPrice: nft.price,
        editions: nft.editions.map((e) => ({ id: e.id, available: e.available })),
      },
    };
    return event;
  }
  const record = findOrder(resourceId);
  if (record) {
    const event: OrderUpdatedEvent = {
      id: createUuid(),
      type: 'order.updated',
      resource: { type: 'order', id: record.order.id },
      version: Math.max(1, record.order.version - 1),
      occurredAt: clock.iso(-60_000),
      audience: { scope: 'user', userId: record.userId },
      data: { status: 'pending', txHash: record.order.txHash, failureReason: null },
    };
    return event;
  }
  return null;
}

let markReady: () => void = () => {};
const ready = new Promise<void>((resolve) => {
  markReady = resolve;
});

export function resolveMocksReady(): void {
  markReady();
}

export const kurioMocks: KurioMocks = {
  scenarios: SCENARIO_NAMES,
  ready,
  async reset(scenario) {
    resetMockState(scenario);
  },
  setScenario(name) {
    return activateScenario(name).names;
  },
  getState() {
    return {
      ...snapshotDb(),
      requestLog: getRequestLog(),
      events: getEventLog(),
      activeScenario: currentScenario().names,
      socket: { connections: socketRegistry.list().length, offline: socketState.offline },
    };
  },
  nft: {
    update(id, patch) {
      updateNft(id, patch);
    },
  },
  orders: {
    resolve(orderId, outcome, reason) {
      resolveOrder(orderId, outcome, reason);
    },
    processDue: () => processDueOrders(),
  },
  session: {
    expire: (userId) => expireSessions(userId),
  },
  socket: {
    drop: () => socketRegistry.closeWhere(() => true, 4004, 'dropped'),
    setOffline(offline) {
      socketState.offline = offline;
      if (offline) socketRegistry.closeWhere(() => true, 4002, 'offline');
    },
    replayLast(type) {
      const event = lastEvent(type);
      if (event) deliver(event);
      return Boolean(event);
    },
    emitStale(resourceId) {
      const event = staleEvent(resourceId);
      if (event) deliver(event);
      return Boolean(event);
    },
  },
};

declare global {
  interface Window {
    __kurioMocks?: KurioMocks;
  }
}

export function installMockControl(): void {
  window.__kurioMocks = kurioMocks;
}
