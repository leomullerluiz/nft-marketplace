/**
 * Publicação de eventos de tempo real. Toda mudança observável no banco passa
 * por aqui, então REST e eventos nunca divergem (§6). A audiência do evento
 * define quem recebe: público → todos; usuário → só as conexões dele.
 */
import { RealtimeEventSchema, type RealtimeEvent } from '@/contracts';
import { socketRegistry, type SocketConnection } from './registry';

const MAX_LOG = 200;
const eventLog: RealtimeEvent[] = [];

function reaches(event: RealtimeEvent, connection: SocketConnection): boolean {
  return event.audience.scope === 'public' || event.audience.userId === connection.userId;
}

/** Entrega sem registrar (usado por reenvio de duplicata e evento antigo). */
export function deliver(event: RealtimeEvent): number {
  let delivered = 0;
  for (const connection of socketRegistry.list()) {
    if (!reaches(event, connection)) continue;
    connection.emit(event.type, event);
    delivered += 1;
  }
  return delivered;
}

/** Valida contra o contrato, registra e entrega. */
export function publish(event: RealtimeEvent): number {
  const valid = RealtimeEventSchema.parse(event);
  eventLog.push(valid);
  if (eventLog.length > MAX_LOG) eventLog.shift();
  return deliver(valid);
}

export function lastEvent(type?: RealtimeEvent['type']): RealtimeEvent | undefined {
  for (let i = eventLog.length - 1; i >= 0; i -= 1) {
    const event = eventLog[i]!;
    if (!type || event.type === type) return event;
  }
  return undefined;
}

export function getEventLog(): RealtimeEvent[] {
  return structuredClone(eventLog);
}

export function clearEventLog(): void {
  eventLog.length = 0;
}
