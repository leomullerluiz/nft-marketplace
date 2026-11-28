import { describe, expect, it, vi } from 'vitest';
import { eth } from '@/lib/eth';
import { api } from '@/services/api';
import { http } from '@/services/http';
import { loginAs } from '@/test/mock-auth';
import { createFixtures } from '../fixtures';
import { DB_STORAGE_KEY } from '../db/database';
import { socketRegistry } from '../socket/registry';
import { installMockControl, kurioMocks, resetMockState } from './api';

function fakeConnection(id: string, userId: string | null) {
  const connection = { id, userId, token: null, emit: vi.fn(), close: vi.fn() };
  socketRegistry.add(connection);
  return connection;
}

describe('API de controle', () => {
  it('mudar preço altera GET /nfts/:id E emite nft.updated com versão nova', async () => {
    const listener = fakeConnection('c1', null);
    const before = await api.nfts.getById('emerald-ape-042');
    kurioMocks.nft.update('emerald-ape-042', { price: eth('1.31') });
    const after = await api.nfts.getById('emerald-ape-042');

    expect(after).toMatchObject({ price: '1.31', version: before.version + 1 });
    expect(listener.emit).toHaveBeenCalledWith(
      'nft.updated',
      expect.objectContaining({
        resource: { type: 'nft', id: 'emerald-ape-042' },
        version: before.version + 1,
        data: expect.objectContaining({ price: '1.31', previousPrice: '1.19' }),
      }),
    );
  });

  it('reset volta ao estado conhecido e limpa o storage da aplicação', async () => {
    await loginAs('ana');
    kurioMocks.nft.update('emerald-ape-042', { price: eth('9') });
    localStorage.setItem('kurio:checkout-draft:u-ana', '{}');
    localStorage.setItem('outra-app', 'fica');
    await kurioMocks.reset();
    const { requestLog: _r, events, activeScenario, socket: _s, ...db } = kurioMocks.getState();
    expect(db).toEqual(createFixtures(42));
    expect(events).toEqual([]);
    expect(activeScenario).toEqual(['default']);
    expect(localStorage.getItem('kurio:checkout-draft:u-ana')).toBeNull();
    expect(localStorage.getItem('outra-app')).toBe('fica');
    expect(localStorage.getItem(DB_STORAGE_KEY)).not.toBeNull();
  });

  it('reset com cenário ativa o cenário', async () => {
    await kurioMocks.reset(['slow', 'favorites-fail']);
    expect(kurioMocks.getState().activeScenario).toEqual(['slow', 'favorites-fail']);
  });

  it('setScenario e lista de cenários', () => {
    expect(kurioMocks.setScenario('payment-rejected')).toEqual(['payment-rejected']);
    expect(kurioMocks.scenarios).toContain('order-timeout');
  });

  it('log de requisições registra método, caminho e status', async () => {
    await api.nfts.getById('nao-existe').catch(() => {});
    expect(kurioMocks.getState().requestLog.at(-1)).toMatchObject({
      method: 'GET',
      path: '/api/nfts/nao-existe',
      status: 404,
    });
  });

  it('expirar sessão', async () => {
    await loginAs('ana');
    expect(kurioMocks.session.expire('u-ana')).toBe(1);
    await expect(api.auth.session()).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  });

  describe('socket', () => {
    it('drop e offline derrubam as conexões', () => {
      const a = fakeConnection('c1', null);
      expect(kurioMocks.socket.drop()).toBe(1);
      expect(a.close).toHaveBeenCalledWith(4004, 'dropped');
      const b = fakeConnection('c2', null);
      kurioMocks.socket.setOffline(true);
      expect(b.close).toHaveBeenCalledWith(4002, 'offline');
      expect(kurioMocks.getState().socket.offline).toBe(true);
      kurioMocks.socket.setOffline(false);
      expect(kurioMocks.getState().socket.offline).toBe(false);
    });

    it('replayLast reenvia o mesmo evento (mesmo id)', () => {
      const listener = fakeConnection('c1', null);
      expect(kurioMocks.socket.replayLast()).toBe(false);
      kurioMocks.nft.update('emerald-ape-042', { price: eth('1.31') });
      expect(kurioMocks.socket.replayLast('nft.updated')).toBe(true);
      const [first, second] = listener.emit.mock.calls.map(([, event]) => event as { id: string });
      expect(second?.id).toBe(first?.id);
    });

    it('emitStale envia versão anterior à atual (NFT e pedido)', async () => {
      const listener = fakeConnection('c1', 'u-ana');
      kurioMocks.nft.update('emerald-ape-042', { price: eth('1.31') });
      expect(kurioMocks.socket.emitStale('emerald-ape-042')).toBe(true);
      const stale = listener.emit.mock.calls.at(-1)![1] as {
        version: number;
        data: { price: string };
      };
      expect(stale).toMatchObject({ version: 1, data: { price: '1.19' } });
      expect(kurioMocks.socket.emitStale('nada')).toBe(false);
    });
  });

  it('instala window.__kurioMocks e resolve ready', async () => {
    installMockControl();
    expect(window.__kurioMocks).toBe(kurioMocks);
  });

  it('resetMockState sem cenário mantém a escolha atual', () => {
    kurioMocks.setScenario('slow');
    resetMockState();
    expect(kurioMocks.getState().activeScenario).toEqual(['slow']);
  });
});

describe('controle via HTTP (/api/__mocks)', () => {
  it('estado, cenário, reset, NFT, pedido, sessão e socket', async () => {
    expect((await http.get('/__mocks/state')).data).toHaveProperty('nfts');
    expect((await http.post('/__mocks/scenario', { scenario: 'slow' })).data).toEqual({
      scenario: ['slow'],
    });
    expect((await http.post('/__mocks/reset', { scenario: 'default' })).data).toEqual({
      scenario: ['default'],
    });

    await http.post('/__mocks/nfts/emerald-ape-042', { price: '2' });
    expect((await api.nfts.getById('emerald-ape-042')).price).toBe('2');
    await expect(http.post('/__mocks/nfts/nao-existe', { price: '2' })).rejects.toMatchObject({
      code: 'NFT_NOT_FOUND',
    });
    await expect(
      http.post('/__mocks/nfts/emerald-ape-042', { price: 'abc' }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });

    await expect(
      http.post('/__mocks/orders/order-0001/resolve', { outcome: 'confirmed' }),
    ).resolves.toBeDefined();
    expect((await http.post('/__mocks/sessions/expire')).data).toEqual({ expired: 0 });
    for (const action of ['drop', 'offline', 'online', 'replay']) {
      await expect(http.post(`/__mocks/socket/${action}`)).resolves.toBeDefined();
    }
    await expect(http.post('/__mocks/socket/explodir')).rejects.toMatchObject({
      code: 'ROUTE_NOT_FOUND',
    });
  });
});
