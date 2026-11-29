import { useCallback, useSyncExternalStore } from 'react';

/** Avalia uma media query agora (fora de React: loaders, prefetch). */
export function matchesMedia(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false;
}

/** Media query reativa (`useMediaQuery('(min-width: 768px)')`). */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => matchesMedia(query),
    () => false,
  );
}

/** Movimento reduzido pedido pelo sistema. */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
