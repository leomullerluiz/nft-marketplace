import { createContext, useContext } from 'react';
import type { SessionController } from './session-controller';
import type { SessionStore } from './session-store';

/** Store + controller de uma árvore do app (criados em `src/app/session-provider.tsx`). */
export interface SessionRuntime {
  store: SessionStore;
  controller: SessionController;
}

export const SessionRuntimeContext = createContext<SessionRuntime | null>(null);

export function useSessionRuntime(): SessionRuntime {
  const runtime = useContext(SessionRuntimeContext);
  if (!runtime) throw new Error('useSessionFacade precisa estar dentro do <SessionProvider>.');
  return runtime;
}
