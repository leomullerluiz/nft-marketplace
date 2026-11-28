import { z } from 'zod';
import { EthStringSchema } from '@/lib/eth';
import { IdSchema, IsoDateSchema, NetworkSchema } from './common';
import { EditionIdSchema } from './nfts';
import { checkTotals } from './totals';

export const QuoteItemSchema = z.object({
  nftId: IdSchema,
  editionId: EditionIdSchema,
  editionLabel: z.string().min(1),
  name: z.string().min(1),
  quantity: z.number().int().min(1),
  unitPrice: EthStringSchema,
  lineTotal: EthStringSchema,
  available: z.number().int().min(0),
});
export type QuoteItem = z.infer<typeof QuoteItemSchema>;

const ItemRef = { nftId: IdSchema, editionId: EditionIdSchema };

/** Diferenças detectadas ao cotar; as bloqueantes impedem confirmar o pedido. */
export const QuoteIssueSchema = z.discriminatedUnion('code', [
  z.object({
    code: z.literal('PRICE_CHANGED'),
    ...ItemRef,
    previousPrice: EthStringSchema,
    currentPrice: EthStringSchema,
  }),
  z.object({
    code: z.literal('INSUFFICIENT_AVAILABILITY'),
    ...ItemRef,
    requested: z.number().int().min(1),
    available: z.number().int().min(0),
  }),
  z.object({ code: z.literal('EDITION_SOLD_OUT'), ...ItemRef }),
  z.object({ code: z.literal('COUPON_EXPIRED'), couponCode: z.string().min(1) }),
  z.object({ code: z.literal('COUPON_INVALID'), couponCode: z.string().min(1) }),
]);
export type QuoteIssue = z.infer<typeof QuoteIssueSchema>;

export const BLOCKING_QUOTE_ISSUES: ReadonlySet<QuoteIssue['code']> = new Set([
  'INSUFFICIENT_AVAILABILITY',
  'EDITION_SOLD_OUT',
]);

export const QuoteCouponSchema = z.object({
  code: z.string().min(1),
  status: z.enum(['applied', 'expired', 'invalid']),
  amount: EthStringSchema,
});

/**
 * Cotação do carrinho atual (`POST /quotes`): fonte dos valores exibidos e
 * referência para criar o pedido (`quoteId` + `hash`).
 */
export const QuoteSchema = z
  .object({
    id: IdSchema,
    /** Muda sempre que qualquer valor da cotação muda (detecta "mudou desde a revisão"). */
    hash: z.string().min(8),
    cartVersion: z.number().int().min(0),
    network: NetworkSchema,
    items: z.array(QuoteItemSchema).min(1),
    subtotal: EthStringSchema,
    discount: EthStringSchema,
    networkFee: EthStringSchema,
    total: EthStringSchema,
    coupon: QuoteCouponSchema.nullable(),
    issues: z.array(QuoteIssueSchema),
    issuedAt: IsoDateSchema,
    expiresAt: IsoDateSchema,
  })
  .superRefine((quote, ctx) => {
    checkTotals(quote, ctx);
    if (Date.parse(quote.expiresAt) <= Date.parse(quote.issuedAt)) {
      ctx.addIssue({
        code: 'custom',
        message: 'expiresAt deve ser após issuedAt',
        path: ['expiresAt'],
      });
    }
  });
export type Quote = z.infer<typeof QuoteSchema>;

/**
 * Corpo de `POST /quotes`: cota o carrinho atual na rede escolhida.
 * `purpose: 'review'` é a cotação da revisão do pedido (SPEC-17); `summary`
 * (padrão) é o resumo do carrinho. O servidor usa isso só para cenários.
 */
export const CreateQuoteInputSchema = z.object({
  network: NetworkSchema,
  purpose: z.enum(['summary', 'review']).optional(),
});
export type CreateQuoteInput = z.infer<typeof CreateQuoteInputSchema>;
