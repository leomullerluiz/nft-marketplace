import { useEffect, useRef } from 'react';
import type { RealtimeEventType } from '@/contracts';
import type { RealtimeHandler } from '@/realtime';
import { useRealtimeRuntime } from './realtime-context';

/**
 * Assina um tipo de evento enquanto o componente está montado (cleanup no
 * unmount). Nunca registrar listener direto no socket.
 */
export function useRealtimeSubscription<T extends RealtimeEventType>(
  type: T,
  handler: RealtimeHandler<T>,
): void {
  const runtime = useRealtimeRuntime();
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  }, [handler]);
  useEffect(() => {
    if (!runtime) return;
    return runtime.client.subscribe(type, ((event) => latest.current(event)) as RealtimeHandler<T>);
  }, [runtime, type]);
}
