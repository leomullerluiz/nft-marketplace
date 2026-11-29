/**
 * Estado da conexão em tempo real para a UI (banner offline):
 * - `connecting`: primeira conexão (sem banner);
 * - `connected`;
 * - `reconnecting`: caiu e o cliente está tentando de novo;
 * - `offline`: navegador sem rede.
 */
export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export interface ConnectionState {
  get(): ConnectionStatus;
  set(status: ConnectionStatus): void;
  subscribe(listener: () => void): () => void;
}

export function createConnectionState(initial: ConnectionStatus = 'connecting'): ConnectionState {
  let status = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => status,
    set(next) {
      if (next === status) return;
      status = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
