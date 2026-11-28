import type { z } from 'zod';
import { add, compare, mul, sub, sum, type EthString } from '@/lib/eth';

interface PricedLine {
  quantity: number;
  unitPrice: EthString;
  lineTotal: EthString;
}

interface Totals {
  items: PricedLine[];
  subtotal: EthString;
  discount: EthString;
  networkFee: EthString;
  total: EthString;
}

/**
 * Coerência dos valores de cotação e pedido, conferida com aritmética exata:
 * linha = preço × qtd; subtotal = Σ linhas; desconto ≤ subtotal;
 * total = subtotal − desconto + taxa. Resposta incoerente vira erro de contrato.
 */
export function checkTotals(value: Totals, ctx: z.RefinementCtx): void {
  value.items.forEach((line, index) => {
    if (compare(mul(line.unitPrice, line.quantity), line.lineTotal) !== 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'lineTotal diferente de unitPrice × quantity',
        path: ['items', index, 'lineTotal'],
      });
    }
  });

  if (compare(sum(value.items.map((line) => line.lineTotal)), value.subtotal) !== 0) {
    ctx.addIssue({
      code: 'custom',
      message: 'subtotal diferente da soma das linhas',
      path: ['subtotal'],
    });
    return;
  }

  if (compare(value.discount, value.subtotal) > 0) {
    ctx.addIssue({ code: 'custom', message: 'desconto maior que o subtotal', path: ['discount'] });
    return;
  }

  const expected = add(sub(value.subtotal, value.discount), value.networkFee);
  if (compare(expected, value.total) !== 0) {
    ctx.addIssue({
      code: 'custom',
      message: `total incoerente: esperado ${expected}`,
      path: ['total'],
    });
  }
}
