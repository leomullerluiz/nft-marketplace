import { z } from 'zod';
import { EthStringSchema } from '@/lib/eth';
import { IdSchema, ImageRefSchema, IsoDateSchema, NetworkSchema } from './common';
import {
  DisplayNameSchema,
  EmailSchema,
  EnsNameSchema,
  NoteSchema,
  UsernameSchema,
} from './fields';
import { EditionIdSchema } from './nfts';
import { checkTotals } from './totals';
import { WalletProviderSchema } from './wallets';

/** Header obrigatório em `POST /orders`: mesma tentativa = mesma chave. */
export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';
/** Header da resposta quando o pedido veio de uma tentativa anterior. */
export const IDEMPOTENT_REPLAYED_HEADER = 'Idempotent-Replayed';
export const IdempotencyKeySchema = z.uuid();

export const OrderStatusSchema = z.enum(['pending', 'confirmed', 'rejected']);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

/** Confirmado e recusado são terminais: nenhum evento os altera. */
export const TERMINAL_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set(['confirmed', 'rejected']);

export const TxHashSchema = z.string().regex(/^0x[a-fA-F0-9]{64}$/, 'Hash de transação inválido');

/** Item do pedido: snapshot no momento da compra (o catálogo pode mudar depois). */
export const OrderItemSchema = z.object({
  nftId: IdSchema,
  editionId: EditionIdSchema,
  editionLabel: z.string().min(1),
  name: z.string().min(1),
  tokenId: z.string().min(1),
  image: ImageRefSchema,
  quantity: z.number().int().min(1),
  unitPrice: EthStringSchema,
  lineTotal: EthStringSchema,
});
export type OrderItem = z.infer<typeof OrderItemSchema>;

export const OrderWalletSchema = z.object({
  id: IdSchema,
  label: z.string().min(1),
  provider: WalletProviderSchema,
  address: z.string().min(1),
});

export const OrderSchema = z
  .object({
    id: IdSchema,
    /** Número legível ("KUR-000123"). */
    number: z.string().min(1),
    status: OrderStatusSchema,
    version: z.number().int().positive(),
    createdAt: IsoDateSchema,
    updatedAt: IsoDateSchema,
    network: NetworkSchema,
    wallet: OrderWalletSchema,
    items: z.array(OrderItemSchema).min(1),
    subtotal: EthStringSchema,
    discount: EthStringSchema,
    coupon: z.object({ code: z.string().min(1), amount: EthStringSchema }).nullable(),
    networkFee: EthStringSchema,
    total: EthStringSchema,
    txHash: TxHashSchema.nullable(),
    failureReason: z.string().min(1).nullable(),
  })
  .superRefine((order, ctx) => {
    checkTotals(order, ctx);
    if (order.status === 'confirmed' && !order.txHash) {
      ctx.addIssue({ code: 'custom', message: 'pedido confirmado sem txHash', path: ['txHash'] });
    }
    if (order.status === 'rejected' && !order.failureReason) {
      ctx.addIssue({
        code: 'custom',
        message: 'pedido recusado sem failureReason',
        path: ['failureReason'],
      });
    }
  });
export type Order = z.infer<typeof OrderSchema>;

export const OrderListSchema = z.array(OrderSchema);

/** Dados do colecionador enviados com o pedido (formulário do pagamento). */
export const CollectorInputSchema = z.object({
  displayName: DisplayNameSchema,
  username: UsernameSchema,
  email: EmailSchema,
  ensName: EnsNameSchema.optional(),
  referralCode: z.string().trim().max(20, 'Código de indicação muito longo').optional(),
});
export type CollectorInput = z.infer<typeof CollectorInputSchema>;

/** Corpo de `POST /orders`. */
export const CreateOrderInputSchema = z.object({
  quoteId: IdSchema,
  quoteHash: z.string().min(8),
  walletId: IdSchema,
  network: NetworkSchema,
  collector: CollectorInputSchema,
  note: NoteSchema.optional(),
});
export type CreateOrderInput = z.infer<typeof CreateOrderInputSchema>;

/** Opcional no formulário: campo vazio vale como "não informado". */
const optionalText = <T extends z.ZodType<string, string>>(schema: T) =>
  z.union([z.literal(''), schema]);

/**
 * Formulário "Perfil do colecionador" do pagamento (SPEC-17): os campos do
 * `CollectorInput` mais a observação. Rede e carteira vêm da seleção da
 * carteira, fora do formulário. Vazios viram `undefined` no envio
 * (`toCreateOrderCollector`).
 */
export const CollectorFormSchema = z.object({
  displayName: DisplayNameSchema,
  username: UsernameSchema,
  email: EmailSchema,
  ensName: optionalText(EnsNameSchema),
  referralCode: z.string().trim().max(20, 'Código de indicação muito longo'),
  note: NoteSchema,
});
export type CollectorFormValues = z.input<typeof CollectorFormSchema>;
export type CollectorFormOutput = z.output<typeof CollectorFormSchema>;

export const EMPTY_COLLECTOR_FORM: CollectorFormValues = {
  displayName: '',
  username: '',
  email: '',
  ensName: '',
  referralCode: '',
  note: '',
};

/** Valores validados do formulário → `collector` e `note` do `POST /orders`. */
export function toCreateOrderCollector(values: CollectorFormOutput): {
  collector: CollectorInput;
  note?: string;
} {
  return {
    collector: {
      displayName: values.displayName,
      username: values.username,
      email: values.email,
      ...(values.ensName ? { ensName: values.ensName } : {}),
      ...(values.referralCode ? { referralCode: values.referralCode } : {}),
    },
    ...(values.note ? { note: values.note } : {}),
  };
}
