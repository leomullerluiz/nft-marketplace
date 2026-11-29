import { useCallback, useSyncExternalStore } from 'react';
import type { RealtimeChange } from './change-feed';
import { useRealtimeRuntime } from './realtime-context';

const EMPTY: readonly RealtimeChange[] = [];

/** Avisos de mudança recentes (banner) e como dispensá-los. */
export function useRealtimeChanges(): {
  changes: readonly RealtimeChange[];
  dismiss(id: number): void;
} {
  const runtime = useRealtimeRuntime();
  const subscribe = useCallback(
    (listener: () => void) => runtime?.changes.subscribe(listener) ?? (() => {}),
    [runtime],
  );
  const get = () => runtime?.changes.getAll() ?? EMPTY;
  const changes = useSyncExternalStore(subscribe, get, get);
  return { changes, dismiss: (id) => runtime?.changes.dismiss(id) };
}
