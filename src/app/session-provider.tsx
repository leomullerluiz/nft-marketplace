import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { SessionRuntimeContext, type SessionRuntime } from '@/facades/session';

interface SessionProviderProps {
  runtime: SessionRuntime;
  /** Normalmente o `RouterProvider`. */
  children: ReactNode;
}

/**
 * Envolve o `RouterProvider`: liga a ponte HTTP, o timer de expiração e a
 * sincronização entre abas, e recupera a sessão salva antes de as rotas
 * carregarem (guards já veem a sessão certa no primeiro acesso).
 *
 * Os filhos só montam depois do `start()`: as primeiras requisições das rotas
 * já saem com o token.
 */
export function SessionProvider({ runtime, children }: SessionProviderProps) {
  const [started, setStarted] = useState(false);
  const state = useSyncExternalStore(
    runtime.store.subscribe,
    runtime.store.getState,
    runtime.store.getState,
  );

  useEffect(() => {
    const stop = runtime.controller.start();
    // Portão de montagem: os filhos (router) só montam com a ponte HTTP já ligada.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStarted(true);
    return stop;
  }, [runtime]);

  const ready = started && state.status !== 'unknown';
  return (
    <SessionRuntimeContext.Provider value={runtime}>
      {ready ? (
        children
      ) : (
        <div className="min-h-screen" aria-busy="true">
          <p role="status" className="sr-only">
            Carregando sua sessão…
          </p>
        </div>
      )}
    </SessionRuntimeContext.Provider>
  );
}
