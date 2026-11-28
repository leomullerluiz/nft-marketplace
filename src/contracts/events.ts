import { z } from 'zod';
import { EthStringSchema } from '@/lib/eth';
import { IdSchema, IsoDateSchema } from './common';
import { EditionIdSchema } from './nfts';
import { OrderStatusSchema, TxHashSchema } from './orders';

const PublicAudience = z.object({ scope: z.literal('public') });
const UserAudience = z.object({ scope: z.literal('user'), userId: IdSchema });

/**
 * Envelope de todo evento de tempo real (§7): identidade estável, recurso
 * afetado e versão. Reenvio do mesmo evento repete o `id` (dedupe); `version`
 * é a versão do recurso APÓS a mudança (eventos antigos são ignorados).
 */
export const RealtimeEventBaseSchema = z.object({
  id: z.uuid(),
  type: z.string().min(1),
  resource: z.object({ type: z.enum(['nft', 'order']), id: IdSchema }),
  version: z.number().int().positive(),
  occurredAt: IsoDateSchema,
  audience: z.discriminatedUnion('scope', [PublicAudience, UserAudience]),
});
export type RealtimeEventBase = z.infer<typeof RealtimeEventBaseSchema>;

export const NftUpdatedEventSchema = RealtimeEventBaseSchema.extend({
  type: z.literal('nft.updated'),
  resource: z.object({ type: z.literal('nft'), id: IdSchema }),
  audience: PublicAudience,
  data: z.object({
    price: EthStringSchema,
    previousPrice: EthStringSchema,
    editions: z.array(z.object({ id: EditionIdSchema, available: z.number().int().min(0) })),
  }),
});
export type NftUpdatedEvent = z.infer<typeof NftUpdatedEventSchema>;

/** Só para o dono do pedido. */
export const OrderUpdatedEventSchema = RealtimeEventBaseSchema.extend({
  type: z.literal('order.updated'),
  resource: z.object({ type: z.literal('order'), id: IdSchema }),
  audience: UserAudience,
  data: z.object({
    status: OrderStatusSchema,
    txHash: TxHashSchema.nullable(),
    failureReason: z.string().min(1).nullable(),
  }),
});
export type OrderUpdatedEvent = z.infer<typeof OrderUpdatedEventSchema>;

export const RealtimeEventSchema = z.discriminatedUnion('type', [
  NftUpdatedEventSchema,
  OrderUpdatedEventSchema,
]);
export type RealtimeEvent = z.infer<typeof RealtimeEventSchema>;
export type RealtimeEventType = RealtimeEvent['type'];

export const REALTIME_EVENT_TYPES = [
  'nft.updated',
  'order.updated',
] as const satisfies readonly RealtimeEventType[];

/** Chave do recurso para controle de versão (`nft:emerald-ape-042`). */
export function resourceKey(event: Pick<RealtimeEventBase, 'resource'>): string {
  return `${event.resource.type}:${event.resource.id}`;
}
