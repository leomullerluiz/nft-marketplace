/**
 * Ids de eventos já aplicados (por sessão), em LRU: uma duplicata não reaplica
 * efeitos e a memória não cresce sem limite.
 */
export interface Dedupe {
  seen(id: string): boolean;
  add(id: string): void;
  clear(): void;
  readonly size: number;
}

export function createDedupe(capacity = 500): Dedupe {
  const ids = new Map<string, true>();
  return {
    seen: (id) => ids.has(id),
    add(id) {
      ids.delete(id);
      ids.set(id, true);
      // Map mantém a ordem de inserção: o primeiro é o mais antigo.
      while (ids.size > capacity) ids.delete(ids.keys().next().value!);
    },
    clear: () => ids.clear(),
    get size() {
      return ids.size;
    },
  };
}
