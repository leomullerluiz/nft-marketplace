/**
 * Avisos de mudança em tempo real exibidos no `RealtimeChangeBanner` e
 * anunciados para leitores de tela. O mesmo recurso em menos de 3s atualiza o
 * aviso existente sem novo anúncio (agrupa rajadas).
 */
import { announce } from '@/lib/announce';

export interface RealtimeChange {
  id: number;
  /** `nft:emerald-ape-042`. */
  key: string;
  messages: string[];
  at: number;
}

export interface ChangeFeed {
  push(key: string, messages: string[]): void;
  dismiss(id: number): void;
  clear(): void;
  getAll(): readonly RealtimeChange[];
  subscribe(listener: () => void): () => void;
}

export const GROUP_WINDOW_MS = 3000;
const MAX_VISIBLE = 3;

export function createChangeFeed(now: () => number = Date.now): ChangeFeed {
  let changes: readonly RealtimeChange[] = [];
  let nextId = 1;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());

  return {
    push(key, messages) {
      if (messages.length === 0) return;
      const at = now();
      const recent = changes.find(
        (change) => change.key === key && at - change.at < GROUP_WINDOW_MS,
      );
      if (recent) {
        changes = changes.map((change) =>
          change === recent ? { ...change, messages, at } : change,
        );
      } else {
        changes = [{ id: nextId++, key, messages, at }, ...changes].slice(0, MAX_VISIBLE);
        announce(messages.join(' '));
      }
      emit();
    },
    dismiss(id) {
      changes = changes.filter((change) => change.id !== id);
      emit();
    },
    clear() {
      changes = [];
      emit();
    },
    getAll: () => changes,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
