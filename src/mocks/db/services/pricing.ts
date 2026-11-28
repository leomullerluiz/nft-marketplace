/**
 * Cálculo da cotação (puro, sem banco): linhas, cupom, taxa de rede e
 * problemas detectados. Toda a aritmética usa `lib/eth` (exata, em wei).
 */
import type { EditionId, Network, Quote, QuoteIssue, QuoteItem } from '@/contracts';
import {
  add,
  compare,
  eth,
  minEth,
  mul,
  percentOf,
  sub,
  sum,
  ZERO_ETH,
  type EthString,
} from '@/lib/eth';
import { stableHash } from '../../utils/random';
import type { CouponRecord } from '../types';

export const NETWORK_FEES: Record<Network, EthString> = {
  ethereum: eth('0.016'),
  polygon: eth('0.002'),
  solana: eth('0.001'),
};

export type CouponEvaluation =
  | { status: 'applied'; coupon: CouponRecord }
  | { status: 'expired'; coupon: CouponRecord }
  | { status: 'invalid' };

export function evaluateCoupon(
  code: string,
  coupons: readonly CouponRecord[],
  now: number,
): CouponEvaluation {
  const coupon = coupons.find((c) => c.code === code.trim().toUpperCase());
  if (!coupon) return { status: 'invalid' };
  if (coupon.expiresAt && Date.parse(coupon.expiresAt) <= now) return { status: 'expired', coupon };
  return { status: 'applied', coupon };
}

/** Desconto nunca passa do subtotal. */
export function couponDiscount(coupon: CouponRecord, subtotal: EthString): EthString {
  const raw = coupon.kind === 'percent' ? percentOf(subtotal, coupon.basisPoints) : coupon.amount;
  return minEth(raw, subtotal);
}

export interface PricingLine {
  nftId: string;
  editionId: EditionId;
  editionLabel: string;
  name: string;
  quantity: number;
  unitPrice: EthString;
  priceAtAdd: EthString;
  available: number;
}

export interface PricingInput {
  lines: PricingLine[];
  couponCode: string | null;
  coupons: readonly CouponRecord[];
  network: Network;
  now: number;
}

export type PricedQuote = Pick<
  Quote,
  'items' | 'subtotal' | 'discount' | 'networkFee' | 'total' | 'coupon' | 'issues' | 'hash'
>;

export function priceQuote(input: PricingInput): PricedQuote {
  const issues: QuoteIssue[] = [];
  const items: QuoteItem[] = input.lines.map((line) => {
    const ref = { nftId: line.nftId, editionId: line.editionId };
    if (compare(line.unitPrice, line.priceAtAdd) !== 0) {
      issues.push({
        code: 'PRICE_CHANGED',
        ...ref,
        previousPrice: line.priceAtAdd,
        currentPrice: line.unitPrice,
      });
    }
    if (line.available === 0) {
      issues.push({ code: 'EDITION_SOLD_OUT', ...ref });
    } else if (line.quantity > line.available) {
      issues.push({
        code: 'INSUFFICIENT_AVAILABILITY',
        ...ref,
        requested: line.quantity,
        available: line.available,
      });
    }
    return {
      ...ref,
      editionLabel: line.editionLabel,
      name: line.name,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      lineTotal: mul(line.unitPrice, line.quantity),
      available: line.available,
    };
  });

  const subtotal = sum(items.map((item) => item.lineTotal));
  let discount = ZERO_ETH;
  let coupon: Quote['coupon'] = null;

  if (input.couponCode) {
    const evaluation = evaluateCoupon(input.couponCode, input.coupons, input.now);
    if (evaluation.status === 'applied') {
      discount = couponDiscount(evaluation.coupon, subtotal);
      coupon = { code: evaluation.coupon.code, status: 'applied', amount: discount };
    } else {
      coupon = { code: input.couponCode, status: evaluation.status, amount: ZERO_ETH };
      issues.push({
        code: evaluation.status === 'expired' ? 'COUPON_EXPIRED' : 'COUPON_INVALID',
        couponCode: input.couponCode,
      });
    }
  }

  const networkFee = NETWORK_FEES[input.network];
  const total = add(sub(subtotal, discount), networkFee);
  // Só o que exige reconfirmação: estoque restante não entra (outra pessoa comprar
  // uma unidade não muda nada para quem ainda tem estoque), mas esgotar entra via issues.
  const hash = `qh_${stableHash({
    network: input.network,
    items: items.map((i) => [i.nftId, i.editionId, i.quantity, i.unitPrice]),
    discount,
    networkFee,
    total,
    coupon: coupon && [coupon.code, coupon.status],
    issues: issues.map((issue) => [
      issue.code,
      'nftId' in issue ? issue.nftId : '',
      'editionId' in issue ? issue.editionId : '',
    ]),
  })}`;

  return { items, subtotal, discount, networkFee, total, coupon, issues, hash };
}
