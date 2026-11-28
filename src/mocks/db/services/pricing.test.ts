import { describe, expect, it } from 'vitest';
import { QuoteSchema } from '@/contracts';
import { add, eth, sub } from '@/lib/eth';
import { FIXTURE_COUPONS } from '../../fixtures';
import type { CouponRecord } from '../types';
import {
  couponDiscount,
  evaluateCoupon,
  NETWORK_FEES,
  priceQuote,
  type PricingLine,
} from './pricing';

const NOW = Date.parse('2026-07-29T12:00:00.000Z');

const line = (overrides: Partial<PricingLine> = {}): PricingLine => ({
  nftId: 'emerald-ape-042',
  editionId: '1-50',
  editionLabel: '1/50',
  name: 'Emerald Ape #042',
  quantity: 2,
  unitPrice: eth('1.19'),
  priceAtAdd: eth('1.19'),
  available: 12,
  ...overrides,
});

const figmaCart = [
  line(),
  line({
    nftId: 'neon-vessel-552',
    editionId: '1-1',
    editionLabel: '1/1',
    name: 'Neon Vessel #552',
    quantity: 1,
    unitPrice: eth('24.45'),
    priceAtAdd: eth('24.45'),
    available: 1,
  }),
];

const price = (overrides: Partial<Parameters<typeof priceQuote>[0]> = {}) =>
  priceQuote({
    lines: figmaCart,
    couponCode: null,
    coupons: FIXTURE_COUPONS,
    network: 'ethereum',
    now: NOW,
    ...overrides,
  });

/** Cotação completa (com campos de identificação) para validar pelo contrato. */
const asQuote = (priced: ReturnType<typeof priceQuote>) => ({
  ...priced,
  id: 'q',
  cartVersion: 1,
  network: 'ethereum' as const,
  issuedAt: '2026-07-29T12:00:00.000Z',
  expiresAt: '2026-07-29T12:02:00.000Z',
});

describe('cotação', () => {
  it('carrinho do Figma: 26.83 + 0.016 = 26.846 ETH', () => {
    const quote = price();
    expect(quote).toMatchObject({
      subtotal: '26.83',
      discount: '0',
      networkFee: '0.016',
      total: '26.846',
      coupon: null,
      issues: [],
    });
    expect(quote.items.map((i) => i.lineTotal)).toEqual(['2.38', '24.45']);
    expect(QuoteSchema.safeParse(asQuote(quote)).success).toBe(true);
  });

  it('KURIO10: 10% do subtotal', () => {
    const quote = price({ couponCode: 'KURIO10' });
    expect(quote.discount).toBe('2.683');
    expect(quote.total).toBe(add(sub(eth('26.83'), eth('2.683')), eth('0.016')));
    expect(quote.coupon).toEqual({ code: 'KURIO10', status: 'applied', amount: '2.683' });
    expect(QuoteSchema.safeParse(asQuote(quote)).success).toBe(true);
  });

  it('GENESIS5: 0.05 fixo, nunca maior que o subtotal', () => {
    expect(price({ couponCode: 'GENESIS5' }).discount).toBe('0.05');
    const tiny = price({
      couponCode: 'GENESIS5',
      lines: [line({ quantity: 1, unitPrice: eth('0.02'), priceAtAdd: eth('0.02') })],
    });
    expect(tiny).toMatchObject({ subtotal: '0.02', discount: '0.02', total: '0.016' });
  });

  it('cupom expirado: desconto zero e problema na cotação', () => {
    const quote = price({ couponCode: 'EXPIRADO' });
    expect(quote.discount).toBe('0');
    expect(quote.coupon).toEqual({ code: 'EXPIRADO', status: 'expired', amount: '0' });
    expect(quote.issues).toEqual([{ code: 'COUPON_EXPIRED', couponCode: 'EXPIRADO' }]);
  });

  it('cupom que deixou de existir: inválido', () => {
    expect(price({ couponCode: 'SUMIU' }).issues).toEqual([
      { code: 'COUPON_INVALID', couponCode: 'SUMIU' },
    ]);
  });

  it.each([
    ['ethereum', '0.016'],
    ['polygon', '0.002'],
    ['solana', '0.001'],
  ] as const)('taxa de rede %s = %s', (network, fee) => {
    expect(price({ network }).networkFee).toBe(fee);
    expect(NETWORK_FEES[network]).toBe(fee);
  });

  it('preço alterado desde que entrou no carrinho', () => {
    const quote = price({ lines: [line({ unitPrice: eth('1.31') })] });
    expect(quote.issues).toEqual([
      {
        code: 'PRICE_CHANGED',
        nftId: 'emerald-ape-042',
        editionId: '1-50',
        previousPrice: '1.19',
        currentPrice: '1.31',
      },
    ]);
    expect(quote.subtotal).toBe('2.62');
  });

  it('estoque insuficiente e edição esgotada', () => {
    expect(price({ lines: [line({ quantity: 3, available: 2 })] }).issues).toEqual([
      {
        code: 'INSUFFICIENT_AVAILABILITY',
        nftId: 'emerald-ape-042',
        editionId: '1-50',
        requested: 3,
        available: 2,
      },
    ]);
    expect(price({ lines: [line({ available: 0 })] }).issues).toEqual([
      { code: 'EDITION_SOLD_OUT', nftId: 'emerald-ape-042', editionId: '1-50' },
    ]);
  });

  it('hash muda quando algo que exige reconfirmação muda', () => {
    const base = price().hash;
    expect(price().hash).toBe(base);
    expect(price({ network: 'polygon' }).hash).not.toBe(base);
    expect(price({ couponCode: 'KURIO10' }).hash).not.toBe(base);
    expect(
      price({ lines: [figmaCart[0]!, { ...figmaCart[1]!, unitPrice: eth('24.5') }] }).hash,
    ).not.toBe(base);
    expect(price({ lines: [figmaCart[0]!, { ...figmaCart[1]!, available: 0 }] }).hash).not.toBe(
      base,
    );
  });

  it('hash não muda se só o estoque restante muda (sem esgotar)', () => {
    expect(price({ lines: [line({ available: 12 })] }).hash).toBe(
      price({ lines: [line({ available: 5 })] }).hash,
    );
  });
});

describe('cupons', () => {
  it('avaliação ignora caixa e espaços', () => {
    expect(evaluateCoupon(' kurio10 ', FIXTURE_COUPONS, NOW).status).toBe('applied');
    expect(evaluateCoupon('EXPIRADO', FIXTURE_COUPONS, NOW).status).toBe('expired');
    expect(evaluateCoupon('NADA', FIXTURE_COUPONS, NOW).status).toBe('invalid');
  });

  it('cupom ainda dentro da validade', () => {
    const coupon: CouponRecord = {
      code: 'FUTURO',
      kind: 'percent',
      basisPoints: 500,
      expiresAt: '2027-01-01T00:00:00.000Z',
    };
    expect(evaluateCoupon('FUTURO', [coupon], NOW).status).toBe('applied');
    expect(couponDiscount(coupon, eth('10'))).toBe('0.5');
  });
});
