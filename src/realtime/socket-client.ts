/**
 * Cliente de tempo real: uma instância `socket.io-client` por sessão, ligada ao
 * roteador de eventos. Trocar de sessão (login, logout, expiração, outro
 * usuário) desmonta a instância anterior por completo e cria outra.
 */
import type { ManagerOptions, Socket, SocketOptions } from 'socket.io-client';
import { REALTIME_EVENT_TYPES, type RealtimeEventType } from '@/contracts';
import { env } from '@/lib/env';
import { afterStartup } from '@/lib/startup-gate';
import { createConnectionState, type ConnectionStatus } from './connection-state';
import { createDedupe } from './dedupe';
import { createEventRouter, type DropReason, type RealtimeHandler } from './event-router';
import { createVersionGuard } from './version-guard';

type Transports = ManagerOptions['transports'];

export interface RealtimeClientOptions {
  url?: string;
  /** Testes em Node: transporte de navegador (WebSocket global interceptado pelo MSW). */
  transports?: Transports;
  /** Reconexão: atraso inicial (ms). */
  reconnectionDelay?: number;
  /** Após uma queda, ao conectar de novo: o REST é a fonte da verdade (reconciliar). */
  onReconnect?: () => void;
  onDrop?: (reason: DropReason, raw: unknown) => void;
}

export interface RealtimeClient {
  /** Conecta com a sessão atual (`token` null = visitante). */
  start(token: string | null, userId: string | null): void;
  /** Nova sessão: remove listeners, desconecta, limpa dedupe/versões e reconecta. */
  resetSession(token: string | null, userId: string | null): void;
  stop(): void;
  subscribe<T extends RealtimeEventType>(type: T, handler: RealtimeHandler<T>): () => void;
  /** Versão vista no REST (eventos com versão ≤ são ignorados). */
  observeVersion(key: string, version: number): void;
  getStatus(): ConnectionStatus;
  subscribeStatus(listener: () => void): () => void;
  /** Diagnóstico: listeners no socket atual (0 após `stop`). */
  listenerCount(): number;
  readonly token: string | null;
  /** Para o navegador voltar a ficar online. */
  reconnectNow(): void;
}

/** Opções do `io()` (exportadas para teste). */
export function socketOptions(
  token: string | null,
  overrides: Pick<RealtimeClientOptions, 'transports' | 'reconnectionDelay'> = {},
): Partial<ManagerOptions & SocketOptions> {
  return {
    transports: overrides.transports ?? ['websocket'], // exigência do binding MSW (SPEC-06)
    query: token ? { token } : {},
    reconnection: true,
    reconnectionDelay: overrides.reconnectionDelay ?? 500,
    reconnectionDelayMax: 5000,
    randomizationFactor: 0, // determinístico nos testes
    autoConnect: true,
    forceNew: true, // nunca reaproveitar o Manager de outra sessão
  };
}

/**
 * Import sob demanda: o engine.io-client guarda o `WebSocket` global ao
 * carregar. Carregado depois de o MSW interceptar o WebSocket (app e testes),
 * as conexões chegam ao servidor simulado. Também tira o cliente do bundle inicial.
 */
const loadIo = () => import('socket.io-client').then((module) => module.io);

export function createRealtimeClient(options: RealtimeClientOptions = {}): RealtimeClient {
  const url = options.url ?? env.VITE_SOCKET_URL;
  const state = createConnectionState();
  const dedupe = createDedupe();
  const versionGuard = createVersionGuard();
  let userId: string | null = null;
  let token: string | null = null;
  let socket: Socket | null = null;
  let epoch = 0;
  let started = false;
  const router = createEventRouter({
    dedupe,
    versionGuard,
    getUserId: () => userId,
    onDrop: options.onDrop,
  });

  const teardown = () => {
    if (!socket) return;
    socket.removeAllListeners();
    socket.io.removeAllListeners();
    socket.disconnect();
    socket = null;
  };

  const open = async () => {
    epoch += 1;
    const mine = epoch;
    router.setEpoch(mine);
    // Com mocks, o WebSocket só é interceptado depois que o MSW inicia.
    await afterStartup();
    const io = await loadIo();
    // Sessão trocou (ou parou) enquanto carregava: esta instância não vale mais.
    if (mine !== epoch) return;
    const instance = io(url, socketOptions(token, options));
    socket = instance;
    let dropped = false;

    for (const type of REALTIME_EVENT_TYPES) {
      instance.on(type, (payload: unknown) => router.handleIncoming(payload, mine));
    }
    instance.on('connect', () => {
      state.set('connected');
      if (dropped) {
        dropped = false;
        options.onReconnect?.();
      }
    });
    instance.on('disconnect', (reason) => {
      if (reason === 'io client disconnect') return;
      dropped = true;
      state.set(
        typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'reconnecting',
      );
    });
    instance.on('connect_error', () => {
      dropped = true;
      state.set(
        typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'reconnecting',
      );
    });
    instance.io.on('reconnect_attempt', () => {
      if (state.get() !== 'offline') state.set('reconnecting');
    });
  };

  return {
    start(nextToken, nextUserId) {
      if (started) return;
      token = nextToken;
      userId = nextUserId;
      state.set('connecting');
      started = true;
      void open();
    },
    resetSession(nextToken, nextUserId) {
      teardown();
      dedupe.clear();
      versionGuard.clear();
      token = nextToken;
      userId = nextUserId;
      state.set('connecting');
      started = true;
      void open();
    },
    stop() {
      started = false;
      teardown();
      epoch += 1;
      router.setEpoch(epoch);
    },
    subscribe: (type, handler) => router.subscribe(type, handler),
    observeVersion: (key, version) => versionGuard.observe(key, version),
    getStatus: () => state.get(),
    subscribeStatus: (listener) => state.subscribe(listener),
    listenerCount() {
      if (!socket) return 0;
      const events = [...REALTIME_EVENT_TYPES, 'connect', 'disconnect', 'connect_error'];
      return (
        events.reduce((total, name) => total + socket!.listeners(name).length, 0) +
        socket.io.listeners('reconnect_attempt').length
      );
    },
    get token() {
      return token;
    },
    reconnectNow() {
      if (socket && !socket.connected) socket.connect();
    },
  };
}
