/**
 * Canal de anúncios para leitores de tela, consumido pelo `LiveRegion`.
 * Facades chamam `announce()` após mutations e eventos de tempo real
 * (SPEC-19 acrescenta fila e agrupamento).
 */
export type Politeness = 'polite' | 'assertive';

export interface Announcement {
  id: number;
  message: string;
  politeness: Politeness;
}

type Listener = (announcement: Announcement) => void;

const listeners = new Set<Listener>();
let nextId = 1;

export function announce(message: string, politeness: Politeness = 'polite'): void {
  const text = message.trim();
  if (!text) return;
  const announcement = { id: nextId++, message: text, politeness };
  listeners.forEach((listener) => listener(announcement));
}

export function subscribeAnnouncements(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
