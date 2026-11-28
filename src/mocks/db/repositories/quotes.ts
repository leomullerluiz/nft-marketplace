import type { Network, Quote } from '@/contracts';
import { BLOCKING_QUOTE_ISSUES } from '@/contracts';
import { clock } from '../../utils/clock';
import { MockHttpError } from '../../utils/http-error';
import { getDb, mutate, nextSequence } from '../database';
import { priceQuote, type PricingLine } from '../services/pricing';
import type { OwnerKey } from '../types';
import { getCart } from './carts';
import { getNft } from './catalog';

export const QUOTE_TTL_MS = 2 * 60_000;

function pricingLines(owner: OwnerKey): PricingLine[] {
  return (getCart(owner)?.lines ?? []).flatMap((line) => {
    const nft = getNft(line.nftId);
    const edition = nft?.editions.find((e) => e.id === line.editionId);
    if (!nft || !edition) return [];
    return [
      {
        nftId: nft.id,
        editionId: edition.id,
        editionLabel: edition.label,
        name: nft.name,
        quantity: line.quantity,
        unitPrice: nft.price,
        priceAtAdd: line.priceAtAdd,
        available: edition.available,
      },
    ];
  });
}

/** Cota o carrinho atual do dono e guarda a cotação (o pedido referencia o id). */
export function createQuote(owner: OwnerKey, network: Network): Quote {
  const cart = getCart(owner);
  const lines = pricingLines(owner);
  if (!cart || lines.length === 0) {
    throw new MockHttpError('VALIDATION_ERROR', { message: 'Seu carrinho está vazio.' });
  }
  const now = clock.now();
  const priced = priceQuote({
    lines,
    couponCode: cart.couponCode,
    coupons: getDb().coupons,
    network,
    now,
  });
  const quote: Quote = {
    id: `quote-${nextSequence()}`,
    cartVersion: cart.version,
    network,
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + QUOTE_TTL_MS).toISOString(),
    ...priced,
  };
  mutate((db) => {
    // Mantém as cotações recentes de cada dono (a revisada continua válida mesmo
    // que o carrinho seja cotado de novo em segundo plano) e o banco pequeno.
    const mine = db.quotes.filter((q) => q.owner === owner).slice(-9);
    const others = db.quotes.filter((q) => q.owner !== owner).slice(-50);
    db.quotes = [...others, ...mine, { quote, owner }];
  });
  return quote;
}

export function findQuote(owner: OwnerKey, id: string): Quote | undefined {
  return getDb().quotes.find((q) => q.owner === owner && q.quote.id === id)?.quote;
}

export function hasBlockingIssues(quote: Quote): boolean {
  return quote.issues.some((issue) => BLOCKING_QUOTE_ISSUES.has(issue.code));
}
