/**
 * Toda mensagem do socket passa por aqui antes de qualquer efeito:
 * epoch da sessão → contrato (zod) → audiência → duplicata → versão → assinantes.
 */
import {
  RealtimeEventSchema,
  resourceKey,
  type RealtimeEvent,
  type RealtimeEventType,
} from '@/contracts';
import type { Dedupe } from './dedupe';
import type { VersionGuard } from './version-guard';

export type RealtimeHandler<T extends RealtimeEventType = RealtimeEventType> = (
  event: Extract<RealtimeEvent, { type: T }>,
) => void;

export type DropReason = 'epoch' | 'contract' | 'audience' | 'duplicate' | 'stale';

export interface EventRouterOptions {
  dedupe: Dedupe;
  versionGuard: VersionGuard;
  /** Usuário da sessão atual (`null` = visitante). */
  getUserId: () => string | null;
  /** Diagnóstico (testes, devtools). */
  onDrop?: (reason: DropReason, raw: unknown) => void;
}

export interface EventRouter {
  /** `true` se o evento foi aplicado. */
  handleIncoming(raw: unknown, epoch: number): boolean;
  subscribe<T extends RealtimeEventType>(type: T, handler: RealtimeHandler<T>): () => void;
  /** Nova sessão: eventos da instância anterior passam a ser ignorados. */
  setEpoch(epoch: number): void;
  readonly epoch: number;
  handlerCount(): number;
}

export function createEventRouter({
  dedupe,
  versionGuard,
  getUserId,
  onDrop,
}: EventRouterOptions): EventRouter {
  let currentEpoch = 0;
  // Handlers guardados sem o tipo exato: o `type` do evento escolhe o conjunto certo.
  const subscribers = new Map<RealtimeEventType, Set<(event: RealtimeEvent) => void>>();

  const drop = (reason: DropReason, raw: unknown) => {
    if (reason === 'contract') console.warn('[tempo real] evento fora do contrato', raw);
    onDrop?.(reason, raw);
    return false;
  };

  return {
    handleIncoming(raw, epoch) {
      if (epoch !== currentEpoch) return drop('epoch', raw);
      const parsed = RealtimeEventSchema.safeParse(raw);
      if (!parsed.success) return drop('contract', raw);
      const event = parsed.data;
      // Defesa extra: o servidor já filtra por usuário.
      if (event.audience.scope === 'user' && event.audience.userId !== getUserId()) {
        return drop('audience', raw);
      }
      if (dedupe.seen(event.id)) return drop('duplicate', raw);
      const key = resourceKey(event);
      if (!versionGuard.isNewer(key, event.version)) {
        dedupe.add(event.id);
        return drop('stale', raw);
      }
      versionGuard.set(key, event.version);
      dedupe.add(event.id);
      subscribers.get(event.type)?.forEach((handler) => {
        try {
          handler(event);
        } catch (error) {
          console.error('[tempo real] falha ao aplicar evento', error);
        }
      });
      return true;
    },
    subscribe(type, handler) {
      const set = subscribers.get(type) ?? new Set();
      const stored = handler as unknown as (event: RealtimeEvent) => void;
      set.add(stored);
      subscribers.set(type, set);
      return () => {
        set.delete(stored);
      };
    },
    setEpoch(epoch) {
      currentEpoch = epoch;
    },
    get epoch() {
      return currentEpoch;
    },
    handlerCount: () => [...subscribers.values()].reduce((total, set) => total + set.size, 0),
  };
}
