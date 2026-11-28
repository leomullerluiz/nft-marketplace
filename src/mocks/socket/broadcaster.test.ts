import { describe, expect, it, vi } from 'vitest';
import { sampleNftUpdatedEvent, sampleOrderUpdatedEvent } from '@/test/contract-samples';
import {
  createSession,
  expireSessions,
  revokeOtherSessions,
  revokeSession,
} from '../db/repositories/sessions';
import { clearEventLog, deliver, getEventLog, lastEvent, publish } from './broadcaster';
import { socketRegistry, socketState, type SocketConnection } from './registry';

function connect(id: string, userId: string | null, token: string | null = null) {
  const connection = {
    id,
    userId,
    token,
    emit: vi.fn<SocketConnection['emit']>(),
    close: vi.fn<SocketConnection['close']>(),
  };
  socketRegistry.add(connection);
  return connection;
}

describe('broadcaster', () => {
  it('evento público chega a todos (inclusive visitantes)', () => {
    const visitor = connect('c1', null);
    const ana = connect('c2', 'u-ana');
    expect(publish(sampleNftUpdatedEvent())).toBe(2);
    expect(visitor.emit).toHaveBeenCalledWith(
      'nft.updated',
      expect.objectContaining({ type: 'nft.updated' }),
    );
    expect(ana.emit).toHaveBeenCalledOnce();
  });

  it('evento de usuário só chega às conexões daquele usuário', () => {
    const visitor = connect('c1', null);
    const ana = connect('c2', 'u-ana');
    const anaOutraAba = connect('c3', 'u-ana');
    const bruno = connect('c4', 'u-bruno');
    expect(publish(sampleOrderUpdatedEvent())).toBe(2);
    expect(ana.emit).toHaveBeenCalledOnce();
    expect(anaOutraAba.emit).toHaveBeenCalledOnce();
    expect(bruno.emit).not.toHaveBeenCalled();
    expect(visitor.emit).not.toHaveBeenCalled();
  });

  it('valida o evento contra o contrato antes de enviar', () => {
    connect('c1', null);
    expect(() => publish({ ...sampleNftUpdatedEvent(), version: 0 })).toThrow();
    expect(getEventLog()).toHaveLength(0);
  });

  it('registra o histórico e acha o último por tipo', () => {
    const nft = sampleNftUpdatedEvent();
    const order = sampleOrderUpdatedEvent();
    publish(nft);
    publish(order);
    expect(lastEvent()?.id).toBe(order.id);
    expect(lastEvent('nft.updated')?.id).toBe(nft.id);
    expect(getEventLog().map((e) => e.id)).toEqual([nft.id, order.id]);
    clearEventLog();
    expect(lastEvent()).toBeUndefined();
  });

  it('deliver reenvia sem registrar (duplicata com o mesmo id)', () => {
    const ana = connect('c1', 'u-ana');
    const event = sampleNftUpdatedEvent();
    publish(event);
    deliver(event);
    expect(ana.emit).toHaveBeenCalledTimes(2);
    const [first, second] = ana.emit.mock.calls.map(([, payload]) => payload as { id: string });
    expect(second?.id).toBe(first?.id);
    expect(getEventLog()).toHaveLength(1);
  });

  it('histórico limitado a 200 eventos', () => {
    for (let i = 0; i < 205; i += 1) {
      publish({ ...sampleNftUpdatedEvent(), id: crypto.randomUUID() });
    }
    expect(getEventLog()).toHaveLength(200);
  });
});

describe('ciclo de vida das conexões', () => {
  it('logout fecha só as conexões daquele token', () => {
    const session = createSession('u-ana', 60_000);
    const doToken = connect('c1', 'u-ana', session.token);
    const outro = connect('c2', 'u-ana', 'tok_outra_sessao_0001');
    revokeSession(session.token);
    expect(doToken.close).toHaveBeenCalledWith(4000, 'logout');
    expect(outro.close).not.toHaveBeenCalled();
    expect(socketRegistry.list().map((c) => c.id)).toEqual(['c2']);
  });

  it('expirar sessões derruba as conexões autenticadas do usuário', () => {
    createSession('u-ana', 60_000);
    const ana = connect('c1', 'u-ana', 'tok');
    const visitor = connect('c2', null);
    expect(expireSessions('u-ana')).toBe(1);
    expect(ana.close).toHaveBeenCalledWith(4001, 'session-expired');
    expect(visitor.close).not.toHaveBeenCalled();
  });

  it('trocar a senha derruba as outras sessões', () => {
    const atual = connect('c1', 'u-ana', 'tok_atual');
    const outra = connect('c2', 'u-ana', 'tok_outra');
    revokeOtherSessions('u-ana', 'tok_atual');
    expect(atual.close).not.toHaveBeenCalled();
    expect(outra.close).toHaveBeenCalledOnce();
  });

  it('clear fecha tudo e volta a aceitar conexões', () => {
    const a = connect('c1', null);
    socketState.offline = true;
    socketRegistry.clear();
    expect(a.close).toHaveBeenCalledWith(4003, 'reset');
    expect(socketState.offline).toBe(false);
    expect(socketRegistry.list()).toEqual([]);
  });
});
