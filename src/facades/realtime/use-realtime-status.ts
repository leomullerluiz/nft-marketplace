import { useCallback, useSyncExternalStore } from 'react';
import type { ConnectionStatus } from '@/realtime';
import { useRealtimeRuntime } from './realtime-context';

/** Estado da conexão em tempo real (banner offline). Sem provider: `connected`. */
export function useRealtimeStatus(): ConnectionStatus {
  const runtime = useRealtimeRuntime();
  const subscribe = useCallback(
    (listener: () => void) => runtime?.client.subscribeStatus(listener) ?? (() => {}),
    [runtime],
  );
  const get = () => runtime?.client.getStatus() ?? 'connected';
  return useSyncExternalStore(subscribe, get, get);
}
