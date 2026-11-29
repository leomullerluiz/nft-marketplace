/**
 * Cliente de tempo real contra o servidor Socket.IO do MSW (Node): o
 * WebSocket global é interceptado pelo MSW; o cliente carrega o
 * socket.io-client sob demanda (depois da interceptação).
 */
import type { WebSocket as EngineWebSocket } from 'engine.io-client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { eth } from '@/lib/eth';
import { kurioMocks } from '@/mocks/control/api';
import { socketRegistry, socketState } from '@/mocks/socket/registry';
import { loginAs } from '@/test/mock-auth';
import { createRealtimeClient, socketOptions, type RealtimeClient } from './socket-client';

let BrowserWebSocket: typeof EngineWebSocket;
beforeAll(async () => {
  ({ WebSocket: BrowserWebSocket } = await import('engine.io-client'));
});

const clients: RealtimeClient[] = [];
function client(onReconnect = vi.fn()) {
  const instance = createRealtimeClient({
    transports: [BrowserWebSocket],
    reconnectionDelay: 50,
    onReconnect,
  });
  clients.push(instance);
  return { instance, onReconnect };
}

afterEach(() => {
  clients.splice(0).forEach((instance) => instance.stop());
  socketState.offline = false;
});

describe('createRealtimeClient', () => {
  it('opções: só websocket, token na query, reconexão determinística', () => {
    expect(socketOptions('tok_1')).toMatchObject({
      transports: ['websocket'],
      query: { token: 'tok_1' },
      reconnection: true,
      randomizationFactor: 0,
    });
    expect(socketOptions(null).query).toEqual({});
  });

  it('conecta com o token na query (o servidor reconhece o usuário)', async () => {
    const { session, user } = await loginAs('ana');
    const { instance } = client();
    instance.start(session.token, user.id);
    await vi.waitFor(() => expect(instance.getStatus()).toBe('connected'));
    expect(socketRegistry.list().map((connection) => connection.userId)).toEqual(['u-ana']);
  });

  it('nft.updated do servidor chega ao assinante', async () => {
    const { instance } = client();
    const handler = vi.fn();
    instance.subscribe('nft.updated', handler);
    instance.start(null, null);
    await vi.waitFor(() => expect(instance.getStatus()).toBe('connected'));
    kurioMocks.nft.update('emerald-ape-042', { price: eth('1.31') });
    await vi.waitFor(() => expect(handler).toHaveBeenCalledTimes(1));
    expect(handler.mock.calls[0]![0]).toMatchObject({ data: { price: '1.31' } });
  });

  it('resetSession remove os listeners da instância anterior e cria nova conexão', async () => {
    const { session, user } = await loginAs('ana');
    const { instance } = client();
    instance.start(null, null);
    await vi.waitFor(() => expect(instance.getStatus()).toBe('connected'));
    expect(instance.listenerCount()).toBeGreaterThan(0);

    instance.resetSession(session.token, user.id);
    await vi.waitFor(() => expect(instance.getStatus()).toBe('connected'));
    await vi.waitFor(() =>
      expect(socketRegistry.list().map((connection) => connection.userId)).toEqual(['u-ana']),
    );
    instance.stop();
    expect(instance.listenerCount()).toBe(0);
    await vi.waitFor(() => expect(socketRegistry.list()).toHaveLength(0));
  });

  it('queda do servidor → reconnecting → connected chama onReconnect uma vez', async () => {
    const { instance, onReconnect } = client();
    instance.start(null, null);
    await vi.waitFor(() => expect(instance.getStatus()).toBe('connected'));
    socketState.offline = true;
    socketRegistry.closeWhere(() => true, 4002, 'offline');
    await vi.waitFor(() => expect(instance.getStatus()).toBe('reconnecting'));
    socketState.offline = false;
    await vi.waitFor(() => expect(instance.getStatus()).toBe('connected'), { timeout: 3000 });
    expect(onReconnect).toHaveBeenCalledTimes(1);
  });

  it('servidor recusando: "reconnecting"; navegador sem rede: "offline"', async () => {
    socketState.offline = true;
    const { instance } = client();
    const statuses: string[] = [];
    instance.subscribeStatus(() => statuses.push(instance.getStatus()));
    instance.start(null, null);
    await vi.waitFor(() => expect(instance.getStatus()).toBe('reconnecting'));

    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    instance.reconnectNow();
    await vi.waitFor(() => expect(instance.getStatus()).toBe('offline'));
    onLine.mockRestore();
    socketState.offline = false;
    instance.reconnectNow();
    await vi.waitFor(() => expect(instance.getStatus()).toBe('connected'), { timeout: 3000 });
    expect(statuses).toContain('offline');
  });

  it('start repetido não abre outra conexão; token exposto', async () => {
    const { session, user } = await loginAs('ana');
    const { instance } = client();
    instance.start(session.token, user.id);
    instance.start('outro', 'u-bruno');
    expect(instance.token).toBe(session.token);
    await vi.waitFor(() => expect(instance.getStatus()).toBe('connected'));
    expect(socketRegistry.list()).toHaveLength(1);
  });

  it('parar enquanto o cliente carrega: nenhuma conexão é aberta', async () => {
    const { instance } = client();
    instance.start(null, null);
    instance.stop();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(instance.listenerCount()).toBe(0);
    expect(socketRegistry.list()).toHaveLength(0);
  });

  it('versão vinda do REST faz o evento mais antigo ser ignorado', async () => {
    const { instance } = client();
    const handler = vi.fn();
    instance.subscribe('nft.updated', handler);
    instance.observeVersion('nft:emerald-ape-042', 99);
    instance.start(null, null);
    await vi.waitFor(() => expect(instance.getStatus()).toBe('connected'));
    kurioMocks.nft.update('emerald-ape-042', { price: eth('1.31') });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(handler).not.toHaveBeenCalled();
  });
});
