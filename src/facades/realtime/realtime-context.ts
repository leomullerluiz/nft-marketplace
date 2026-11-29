import { createContext, useContext } from 'react';
import type { RealtimeClient } from '@/realtime';
import type { ChangeFeed } from './change-feed';

export interface RealtimeRuntime {
  client: RealtimeClient;
  changes: ChangeFeed;
}

/** Fora do app (testes, stories sem socket) é `null`: hooks viram no-op. */
export const RealtimeContext = createContext<RealtimeRuntime | null>(null);

export function useRealtimeRuntime(): RealtimeRuntime | null {
  return useContext(RealtimeContext);
}
