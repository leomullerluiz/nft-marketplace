/**
 * Última versão conhecida por recurso (`nft:emerald-ape-042` → 7), por sessão.
 * Eventos com versão igual ou menor são antigos e não regridem o estado.
 * Respostas REST também elevam o piso (`observe`).
 */
export interface VersionGuard {
  isNewer(key: string, version: number): boolean;
  set(key: string, version: number): void;
  /** Versão vista no REST: só sobe, nunca desce. */
  observe(key: string, version: number): void;
  get(key: string): number | undefined;
  clear(): void;
}

export function createVersionGuard(): VersionGuard {
  const versions = new Map<string, number>();
  const raise = (key: string, version: number) => {
    const current = versions.get(key);
    if (current === undefined || version > current) versions.set(key, version);
  };
  return {
    isNewer: (key, version) => version > (versions.get(key) ?? 0),
    set: raise,
    observe: raise,
    get: (key) => versions.get(key),
    clear: () => versions.clear(),
  };
}
