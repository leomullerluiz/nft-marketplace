import type { Quote, QuoteItem } from '@/contracts';
import { compare, type EthString } from '@/lib/eth';

interface ItemRef {
  /** `nftId:editionId`. */
  key: string;
  name: string;
  editionLabel: string;
}

/** O que mudou entre a cotação que o usuário viu e a nova (exige nova confirmação). */
export type QuoteChange =
  | (ItemRef & { kind: 'price'; before: EthString; after: EthString })
  | (ItemRef & { kind: 'sold-out' })
  | (ItemRef & { kind: 'availability'; requested: number; available: number })
  | (ItemRef & { kind: 'removed' })
  | { kind: 'coupon'; code: string; status: 'expired' | 'invalid' | 'removed'; before: EthString }
  | { kind: 'fee'; before: EthString; after: EthString }
  | { kind: 'total'; before: EthString; after: EthString };

const keyOf = (item: Pick<QuoteItem, 'nftId' | 'editionId'>) => `${item.nftId}:${item.editionId}`;
const refOf = (item: QuoteItem): ItemRef => ({
  key: keyOf(item),
  name: item.name,
  editionLabel: item.editionLabel,
});

/** Esgotado e estoque insuficiente impedem a compra (só voltando ao carrinho). */
export function isBlockingChange(change: QuoteChange): boolean {
  return change.kind === 'sold-out' || change.kind === 'availability';
}

/**
 * Diferenças, em ordem estável: itens (na ordem da nova cotação), itens que
 * saíram, cupom, taxa e total. Sem cotação anterior, só os bloqueios da nova.
 */
export function diffQuotes(previous: Quote | null, next: Quote): QuoteChange[] {
  const changes: QuoteChange[] = [];
  const before = new Map(previous?.items.map((item) => [keyOf(item), item]));

  for (const item of next.items) {
    const ref = refOf(item);
    const old = before.get(ref.key);
    if (old && compare(old.unitPrice, item.unitPrice) !== 0) {
      changes.push({ ...ref, kind: 'price', before: old.unitPrice, after: item.unitPrice });
    }
    for (const issue of next.issues) {
      if (!('nftId' in issue) || keyOf(issue) !== ref.key) continue;
      if (issue.code === 'EDITION_SOLD_OUT') changes.push({ ...ref, kind: 'sold-out' });
      if (issue.code === 'INSUFFICIENT_AVAILABILITY') {
        changes.push({
          ...ref,
          kind: 'availability',
          requested: issue.requested,
          available: issue.available,
        });
      }
    }
  }

  if (previous) {
    const now = new Set(next.items.map(keyOf));
    for (const item of previous.items) {
      if (!now.has(keyOf(item))) changes.push({ ...refOf(item), kind: 'removed' });
    }
  }

  const coupon = previous?.coupon;
  const lost = next.coupon?.status === 'expired' || next.coupon?.status === 'invalid';
  if (lost && (!previous || coupon?.status === 'applied')) {
    changes.push({
      kind: 'coupon',
      code: next.coupon!.code,
      status: next.coupon!.status as 'expired' | 'invalid',
      before: coupon?.amount ?? next.coupon!.amount,
    });
  } else if (coupon?.status === 'applied' && !next.coupon) {
    changes.push({ kind: 'coupon', code: coupon.code, status: 'removed', before: coupon.amount });
  }

  if (previous && compare(previous.networkFee, next.networkFee) !== 0) {
    changes.push({ kind: 'fee', before: previous.networkFee, after: next.networkFee });
  }
  if (previous && compare(previous.total, next.total) !== 0) {
    changes.push({ kind: 'total', before: previous.total, after: next.total });
  }
  return changes;
}
