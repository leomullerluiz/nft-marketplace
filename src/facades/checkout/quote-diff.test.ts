import { describe, expect, it } from 'vitest';
import type { Quote } from '@/contracts';
import { eth } from '@/lib/eth';
import { sampleQuote } from '@/test/contract-samples';
import { diffQuotes, isBlockingChange } from './quote-diff';

const base = sampleQuote();
const [ape, vessel] = base.items as [Quote['items'][0], Quote['items'][0]];
const withApe = (patch: Partial<typeof ape>, rest: Partial<Quote> = {}): Quote =>
  sampleQuote({ items: [{ ...ape, ...patch }, vessel], ...rest });

describe('diffQuotes', () => {
  it('mesma cotação: sem mudanças', () => {
    expect(diffQuotes(base, sampleQuote({ id: 'quote-2' }))).toEqual([]);
  });

  it('preço subiu e baixou, com total', () => {
    const up = diffQuotes(base, withApe({ unitPrice: eth('1.31') }, { total: eth('27.086') }));
    expect(up).toEqual([
      expect.objectContaining({
        kind: 'price',
        name: 'Emerald Ape #042',
        before: '1.19',
        after: '1.31',
      }),
      { kind: 'total', before: '26.846', after: '27.086' },
    ]);
    const down = diffQuotes(base, withApe({ unitPrice: eth('0.99') }));
    expect(down[0]).toMatchObject({ kind: 'price', before: '1.19', after: '0.99' });
  });

  it('item esgotado e estoque insuficiente são bloqueantes', () => {
    const changes = diffQuotes(
      base,
      sampleQuote({
        issues: [
          { code: 'EDITION_SOLD_OUT', nftId: 'emerald-ape-042', editionId: '1-50' },
          {
            code: 'INSUFFICIENT_AVAILABILITY',
            nftId: 'neon-vessel-552',
            editionId: '1-1',
            requested: 2,
            available: 1,
          },
        ],
      }),
    );
    expect(changes.map((change) => change.kind)).toEqual(['sold-out', 'availability']);
    expect(changes.every(isBlockingChange)).toBe(true);
  });

  it('sem cotação anterior: só os bloqueios da nova', () => {
    expect(diffQuotes(null, base)).toEqual([]);
    expect(
      diffQuotes(
        null,
        sampleQuote({
          issues: [{ code: 'EDITION_SOLD_OUT', nftId: 'emerald-ape-042', editionId: '1-50' }],
        }),
      ),
    ).toEqual([expect.objectContaining({ kind: 'sold-out', editionLabel: '1/50' })]);
  });

  it('cupom expirado e cupom removido', () => {
    const applied = sampleQuote({
      coupon: { code: 'KURIO10', status: 'applied', amount: eth('2.683') },
      discount: eth('2.683'),
      total: eth('24.163'),
    });
    expect(
      diffQuotes(
        applied,
        sampleQuote({ coupon: { code: 'KURIO10', status: 'expired', amount: eth('0') } }),
      ),
    ).toEqual([
      { kind: 'coupon', code: 'KURIO10', status: 'expired', before: '2.683' },
      { kind: 'total', before: '24.163', after: '26.846' },
    ]);
    expect(diffQuotes(applied, base)[0]).toEqual({
      kind: 'coupon',
      code: 'KURIO10',
      status: 'removed',
      before: '2.683',
    });
    // Já expirado na cotação vista: não é novidade.
    const expired = sampleQuote({ coupon: { code: 'X', status: 'expired', amount: eth('0') } });
    expect(diffQuotes(expired, expired)).toEqual([]);
  });

  it('taxa de rede mudou', () => {
    expect(diffQuotes(base, sampleQuote({ networkFee: eth('0.02'), total: eth('26.85') }))).toEqual(
      [
        { kind: 'fee', before: '0.016', after: '0.02' },
        { kind: 'total', before: '26.846', after: '26.85' },
      ],
    );
  });

  it('ordem estável: itens na ordem da nova cotação, removidos, cupom, taxa, total', () => {
    const next = sampleQuote({
      items: [{ ...vessel, unitPrice: eth('25') }],
      networkFee: eth('0.02'),
      total: eth('25.02'),
    });
    expect(diffQuotes(base, next).map((change) => change.kind)).toEqual([
      'price',
      'removed',
      'fee',
      'total',
    ]);
    expect(diffQuotes(base, next)).toEqual(diffQuotes(base, structuredClone(next)));
  });
});
