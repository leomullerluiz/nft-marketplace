/**
 * Sincronização dos favoritos com o servidor, compartilhada por todas as
 * telas de um mesmo `QueryClient`:
 *
 * - otimista: o cache muda no clique, antes da resposta;
 * - serializada por NFT: com uma requisição em andamento, novos cliques só
 *   atualizam o estado desejado; ao terminar, envia o último (o último clique vence);
 * - rollback: se falhar, o cache volta ao estado de antes da sequência de cliques.
 */
import type { QueryClient } from '@tanstack/react-query';
import type { FavoritesResponse, NftSummary } from '@/contracts';
import { announce } from '@/lib/announce';
import { notify } from '@/lib/notify';
import { api } from '@/services/api';
import { applyToggle } from './apply-toggle';
import { favoritesKeys } from './favorites.queries';

export interface ToggleRequest {
  userId: string;
  nftId: string;
  nftName: string;
  /** Estado desejado; sem ele, inverte o estado atual do cache. */
  next?: boolean;
  /** Card em mãos: entra na lista de interesse na hora. */
  summary?: NftSummary;
}

interface Entry {
  request: ToggleRequest & { next: boolean };
  /** Estado que o usuário quer agora. */
  desired: boolean;
  /** Último estado confirmado pelo servidor. */
  confirmed: boolean;
  /** Cache antes do primeiro clique da sequência (para o rollback). */
  snapshot: FavoritesResponse | undefined;
  running: boolean;
}

export class FavoritesSync {
  private readonly entries = new Map<string, Entry>();
  private readonly listeners = new Set<() => void>();
  private pending: ReadonlySet<string> = new Set();

  constructor(private readonly queryClient: QueryClient) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** NFTs com requisição em andamento (para `aria-busy`). */
  getPending = () => this.pending;

  private emit() {
    this.pending = new Set([...this.entries.values()].map((entry) => entry.request.nftId));
    this.listeners.forEach((listener) => listener());
  }

  async toggle(request: ToggleRequest): Promise<void> {
    const queryKey = favoritesKeys.all(request.userId);
    const entryKey = `${request.userId}:${request.nftId}`;
    // Uma busca em andamento não pode sobrescrever o estado otimista.
    await this.queryClient.cancelQueries({ queryKey });
    // Calculado aqui (após o await): cliques seguidos sempre alternam a partir do último.
    const current = this.queryClient
      .getQueryData<FavoritesResponse>(queryKey)
      ?.nftIds.includes(request.nftId);
    const next = request.next ?? !current;

    let entry = this.entries.get(entryKey);
    if (!entry) {
      const snapshot = this.queryClient.getQueryData<FavoritesResponse>(queryKey);
      entry = {
        request: { ...request, next },
        desired: next,
        confirmed: snapshot?.nftIds.includes(request.nftId) ?? false,
        snapshot,
        running: false,
      };
      this.entries.set(entryKey, entry);
    }
    entry.desired = next;
    entry.request = { ...entry.request, ...request, next };
    this.queryClient.setQueryData<FavoritesResponse>(queryKey, (old) =>
      applyToggle(old, request.nftId, next, request.summary),
    );
    announce(
      next
        ? `${request.nftName} adicionado aos favoritos`
        : `${request.nftName} removido dos favoritos`,
    );
    this.emit();
    if (!entry.running) await this.run(entryKey, entry);
  }

  private async run(entryKey: string, entry: Entry): Promise<void> {
    const { userId, nftId, nftName } = entry.request;
    const queryKey = favoritesKeys.all(userId);
    entry.running = true;
    try {
      while (entry.confirmed !== entry.desired) {
        const target = entry.desired;
        if (target) await api.favorites.add(nftId);
        else await api.favorites.remove(nftId);
        entry.confirmed = target;
      }
      this.entries.delete(entryKey);
    } catch {
      this.entries.delete(entryKey);
      // Rollback: volta ao estado de antes dos cliques.
      this.queryClient.setQueryData(queryKey, entry.snapshot);
      const retry = { ...entry.request, next: entry.desired };
      notify.error(`Não foi possível atualizar os favoritos de ${nftName}.`, {
        id: `favorite-error-${nftId}`,
        action: { label: 'Tentar novamente', onClick: () => void this.toggle(retry) },
      });
    } finally {
      entry.running = false;
      this.emit();
      if (!this.hasPendingFor(userId)) {
        void this.queryClient.invalidateQueries({ queryKey });
      }
    }
  }

  private hasPendingFor(userId: string): boolean {
    return [...this.entries.values()].some((entry) => entry.request.userId === userId);
  }
}

const instances = new WeakMap<QueryClient, FavoritesSync>();

/** Um sincronizador por `QueryClient` (todas as telas veem o mesmo estado). */
export function favoritesSyncFor(queryClient: QueryClient): FavoritesSync {
  let sync = instances.get(queryClient);
  if (!sync) {
    sync = new FavoritesSync(queryClient);
    instances.set(queryClient, sync);
  }
  return sync;
}
