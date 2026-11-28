import { z } from 'zod';
import { EthStringSchema } from '@/lib/eth';
import { IdSchema, ImageRefSchema, IsoDateSchema } from './common';
import { EditionIdSchema } from './nfts';

/** Header que identifica o carrinho do visitante (uuid no localStorage). */
export const CART_TOKEN_HEADER = 'X-Cart-Token';

export const CartIssueSchema = z.discriminatedUnion('code', [
  z.object({
    code: z.literal('PRICE_CHANGED'),
    previousPrice: EthStringSchema,
    currentPrice: EthStringSchema,
  }),
  z.object({
    code: z.literal('INSUFFICIENT_AVAILABILITY'),
    requested: z.number().int().min(1),
    available: z.number().int().min(0),
  }),
  z.object({ code: z.literal('EDITION_SOLD_OUT') }),
]);
export type CartIssue = z.infer<typeof CartIssueSchema>;

/** Problemas que impedem seguir para o pagamento. */
export const BLOCKING_CART_ISSUES: ReadonlySet<CartIssue['code']> = new Set([
  'INSUFFICIENT_AVAILABILITY',
  'EDITION_SOLD_OUT',
]);

/** Linha do carrinho = NFT + edição. */
export const CartItemSchema = z.object({
  id: IdSchema,
  nftId: IdSchema,
  editionId: EditionIdSchema,
  editionLabel: z.string().min(1),
  quantity: z.number().int().min(1),
  unitPrice: EthStringSchema,
  priceAtAdd: EthStringSchema,
  available: z.number().int().min(0),
  maxPerOrder: z.number().int().min(1),
  nft: z.object({
    name: z.string().min(1),
    tokenId: z.string().min(1),
    image: ImageRefSchema,
    version: z.number().int().positive(),
  }),
  issues: z.array(CartIssueSchema),
});
export type CartItem = z.infer<typeof CartItemSchema>;

export const CartOwnerSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('guest') }),
  z.object({ type: z.literal('user'), userId: IdSchema }),
]);
export type CartOwner = z.infer<typeof CartOwnerSchema>;

export const CartSchema = z
  .object({
    id: IdSchema,
    owner: CartOwnerSchema,
    items: z.array(CartItemSchema),
    coupon: z.object({ code: z.string().min(1) }).nullable(),
    /** Soma das quantidades (contador do header). */
    itemCount: z.number().int().min(0),
    version: z.number().int().min(0),
    updatedAt: IsoDateSchema,
  })
  .refine((cart) => cart.itemCount === cart.items.reduce((n, item) => n + item.quantity, 0), {
    message: 'itemCount diferente da soma das quantidades',
    path: ['itemCount'],
  });
export type Cart = z.infer<typeof CartSchema>;

const QuantitySchema = z
  .number({ error: 'Informe a quantidade' })
  .int('A quantidade precisa ser um número inteiro')
  .min(1, 'A quantidade mínima é 1');

/** Corpo de `POST /cart/items`. */
export const AddCartItemInputSchema = z.object({
  nftId: IdSchema,
  editionId: EditionIdSchema,
  quantity: QuantitySchema,
});
export type AddCartItemInput = z.infer<typeof AddCartItemInputSchema>;

/** Corpo de `PATCH /cart/items/:itemId` (remover é `DELETE`, nunca quantidade 0). */
export const UpdateCartItemInputSchema = z.object({ quantity: QuantitySchema });
export type UpdateCartItemInput = z.infer<typeof UpdateCartItemInputSchema>;

/** Corpo de `PUT /cart/coupon`. Códigos são comparados em maiúsculas. */
export const CouponInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Informe o código promocional')
    .max(20, 'Código promocional muito longo')
    .toUpperCase(),
});
export type CouponInput = z.infer<typeof CouponInputSchema>;

/** Corpo de `POST /cart/merge` (ao autenticar, junta o carrinho do visitante). */
export const MergeCartInputSchema = z.object({ guestCartToken: z.uuid() });
export type MergeCartInput = z.infer<typeof MergeCartInputSchema>;
