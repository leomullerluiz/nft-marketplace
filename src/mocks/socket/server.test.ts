/**
 * Ponta a ponta do tempo real simulado: `socket.io-client` real ↔ servidor
 * Socket.IO do MSW (@mswjs/socket.io-binding). O cliente da aplicação
 * (reconexão, dedupe, versão) é a SPEC-16; aqui provamos o servidor.
 */
import type { WebSocket as EngineWebSocket } from 'engine.io-client';
import type { io as SocketIo, Socket } from 'socket.io-client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { eth } from '@/lib/eth';
import { env } from '@/lib/env';
import { loginAs } from '@/test/mock-auth';
import { kurioMocks } from '../control/api';
import { socketRegistry } from './registry';

const sockets: Socket[] = [];

/**
 * Em Node o engine.io-client usaria o pacote `ws`, que o MSW não intercepta.
 * Usamos o transporte de navegador (WebSocket global, como no app), importado
 * só depois de o MSW ligar a interceptação: o módulo captura o WebSocket global
 * ao carregar.
 */
let io: typeof SocketIo;
let BrowserWebSocket: typeof EngineWebSocket;

beforeAll(async () => {
  ({ io } = await import('socket.io-client'));
  ({ WebSocket: BrowserWebSocket } = await import('engine.io-client'));
});

const options = (token?: string) => ({
  transports: [BrowserWebSocket],
  query: token ? { token } : {},
  reconnection: false,
  forceNew: true,
});

function connect(token?: string): Promise<Socket> {
  const socket = io(env.VITE_SOCKET_URL, options(token));
  sockets.push(socket);
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

function nextEvent<T>(socket: Socket, type: string, timeoutMs = 2000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`sem ${type} em ${timeoutMs}ms`)), timeoutMs);
    socket.once(type, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

afterEach(() => {
  for (const socket of sockets.splice(0)) socket.disconnect();
});

describe('servidor Socket.IO simulado', () => {
  it('aceita a conexão e registra visitante', async () => {
    const socket = await connect();
    expect(socket.connected).toBe(true);
    await expect.poll(() => socketRegistry.list().length).toBe(1);
    expect(socketRegistry.list()[0]?.userId).toBeNull();
  });

  it('identifica o usuário pelo token da query', async () => {
    const { session } = await loginAs('ana');
    await connect(session.token);
    await expect.poll(() => socketRegistry.list()[0]?.userId).toBe('u-ana');
  });

  it('nft.updated chega ao cliente com a versão nova (controle → banco → evento)', async () => {
    const socket = await connect();
    await expect.poll(() => socketRegistry.list().length).toBe(1);
    const received = nextEvent<{ version: number; data: { price: string } }>(socket, 'nft.updated');
    kurioMocks.nft.update('emerald-ape-042', { price: eth('1.31') });
    await expect(received).resolves.toMatchObject({ version: 2, data: { price: '1.31' } });
  });

  it('cenário offline recusa a conexão', async () => {
    kurioMocks.setScenario('offline');
    const socket = io(env.VITE_SOCKET_URL, options());
    sockets.push(socket);
    // connect_error (e não um travamento): é o que dispara a reconexão automática do cliente.
    const error = await new Promise<Error>((resolve) => socket.once('connect_error', resolve));
    expect(error).toBeInstanceOf(Error);
    expect(socket.connected).toBe(false);
    expect(socketRegistry.list()).toHaveLength(0);
  });

  it('heartbeat: a conexão sobrevive além do pingTimeout (25s + 5s) do Engine.IO', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const socket = await connect();
      const reasons: string[] = [];
      socket.on('disconnect', (reason) => reasons.push(reason));
      for (let elapsed = 0; elapsed < 65_000; elapsed += 5_000) {
        await vi.advanceTimersByTimeAsync(5_000);
      }
      expect(reasons).toEqual([]);
      expect(socket.connected).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('drop derruba a conexão (o cliente da SPEC-16 reconecta)', async () => {
    const socket = await connect();
    await expect.poll(() => socketRegistry.list().length).toBe(1);
    const disconnected = new Promise<string>((resolve) => socket.once('disconnect', resolve));
    kurioMocks.socket.drop();
    await expect(disconnected).resolves.toBe('transport close');
  });
});
