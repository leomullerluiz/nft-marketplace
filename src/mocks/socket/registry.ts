/**
 * Conexões Socket.IO abertas no servidor simulado. A abstração permite testar
 * o broadcaster sem WebSocket real.
 */
export interface SocketConnection {
  id: string;
  /** null = visitante (só recebe eventos públicos). */
  userId: string | null;
  token: string | null;
  emit(type: string, payload: unknown): void;
  close(code?: number, reason?: string): void;
}

const connections = new Map<string, SocketConnection>();

/** Estado de rede do "servidor": offline recusa conexões novas. */
export const socketState = { offline: false };

export const socketRegistry = {
  add(connection: SocketConnection): void {
    connections.set(connection.id, connection);
  },
  remove(id: string): void {
    connections.delete(id);
  },
  list(): SocketConnection[] {
    return [...connections.values()];
  },
  /** Fecha as conexões que satisfazem o filtro (o cliente reconecta sozinho). */
  /** Códigos de fechamento na faixa de aplicação (4000–4999). */
  closeWhere(
    predicate: (connection: SocketConnection) => boolean,
    code = 4000,
    reason = 'closed',
  ): number {
    let closed = 0;
    for (const connection of [...connections.values()]) {
      if (!predicate(connection)) continue;
      connections.delete(connection.id);
      connection.close(code, reason);
      closed += 1;
    }
    return closed;
  },
  clear(): void {
    this.closeWhere(() => true, 4003, 'reset');
    socketState.offline = false;
  },
};
