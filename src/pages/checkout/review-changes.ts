import type { ReviewChangeItem } from '@/components/marketplace/checkout';
import type { QuoteChange } from '@/facades/checkout';
import { compare, formatEth } from '@/lib/eth';

/** Diff da facade → texto da revisão (antes/depois e o tom do ícone). */
export function toReviewChanges(changes: readonly QuoteChange[]): ReviewChangeItem[] {
  return changes.map((change): ReviewChangeItem => {
    switch (change.kind) {
      case 'price': {
        const up = compare(change.after, change.before) > 0;
        return {
          id: `price:${change.key}`,
          text: `O preço de ${change.name} (edição ${change.editionLabel}) ${up ? 'subiu' : 'baixou'}.`,
          before: formatEth(change.before),
          after: formatEth(change.after),
          tone: up ? 'up' : 'down',
        };
      }
      case 'sold-out':
        return {
          id: `sold-out:${change.key}`,
          text: `A edição ${change.editionLabel} de ${change.name} esgotou.`,
          tone: 'blocked',
        };
      case 'availability':
        return {
          id: `availability:${change.key}`,
          text: `Restam ${change.available} da edição ${change.editionLabel} de ${change.name}; você pediu ${change.requested}.`,
          tone: 'blocked',
        };
      case 'removed':
        return {
          id: `removed:${change.key}`,
          text: `${change.name} (edição ${change.editionLabel}) saiu do pedido.`,
          tone: 'info',
        };
      case 'coupon': {
        const text = {
          expired: `O cupom ${change.code} expirou e o desconto saiu do total.`,
          invalid: `O cupom ${change.code} não é mais válido e o desconto saiu do total.`,
          removed: `O cupom ${change.code} foi removido.`,
        }[change.status];
        return { id: `coupon:${change.code}`, text, tone: 'info' };
      }
      case 'fee':
        return {
          id: 'fee',
          text: 'A taxa de rede mudou.',
          before: formatEth(change.before),
          after: formatEth(change.after),
          tone: compare(change.after, change.before) > 0 ? 'up' : 'down',
        };
      case 'total':
        return {
          id: 'total',
          text: 'O total do pedido mudou.',
          before: formatEth(change.before),
          after: formatEth(change.after),
          tone: compare(change.after, change.before) > 0 ? 'up' : 'down',
        };
    }
  });
}
