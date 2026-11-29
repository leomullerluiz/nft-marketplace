import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { registerOrderEffects } from '@/facades/orders';
import { createChangeFeed, RealtimeContext, registerNftEffects } from '@/facades/realtime';
import { useSessionRuntime } from '@/facades/session';
import { createRealtimeClient, type RealtimeClientOptions } from '@/realtime';
import { observeRestVersions, reconcile } from './realtime-sync';

interface RealtimeProviderProps {
  children: ReactNode;
  /** Testes: transporte e atraso de reconexão. */
  clientOptions?: Pick<RealtimeClientOptions, 'transports' | 'reconnectionDelay' | 'url'>;
}

/**
 * Liga o cliente de tempo real à sessão (dentro do `SessionProvider`): conecta
 * como visitante ou usuário e troca de instância a cada mudança de sessão.
 * Registra os efeitos de `nft.updated` e `order.updated` e reconcilia com REST ao reconectar.
 */
export function RealtimeProvider({ children, clientOptions }: RealtimeProviderProps) {
  const queryClient = useQueryClient();
  const session = useSessionRuntime();
  const [runtime] = useState(() => ({
    client: createRealtimeClient({
      ...clientOptions,
      onReconnect: () => void reconcile(queryClient),
    }),
    changes: createChangeFeed(),
  }));

  useEffect(() => {
    const { client, changes } = runtime;
    const { store } = session;
    const userIdOf = () => {
      const state = store.getState();
      return state.status === 'authenticated' ? state.user.id : null;
    };
    client.start(store.getToken(), userIdOf());
    // Login, logout, expiração ou outro usuário: nova instância, sem nada da anterior.
    const unsubscribeSession = store.subscribe(() => {
      if (store.getToken() === client.token) return;
      changes.clear();
      client.resetSession(store.getToken(), userIdOf());
    });
    const unregisterEffects = registerNftEffects(client, queryClient, changes);
    const unregisterOrders = registerOrderEffects(client, queryClient, userIdOf);
    const unobserve = observeRestVersions(client, queryClient);
    const online = () => {
      client.reconnectNow();
      void reconcile(queryClient);
    };
    window.addEventListener('online', online);
    return () => {
      unsubscribeSession();
      unregisterEffects();
      unregisterOrders();
      unobserve();
      window.removeEventListener('online', online);
      client.stop();
    };
  }, [runtime, session, queryClient]);

  return <RealtimeContext.Provider value={runtime}>{children}</RealtimeContext.Provider>;
}
