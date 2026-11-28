import type { AddCartItemInput, Cart, CartIssue, CartItem, EditionId } from '@/contracts';
import { compare } from '@/lib/eth';
import { MockHttpError } from '../../utils/http-error';
import { clock } from '../../utils/clock';
import { evaluateCoupon } from '../services/pricing';
import { getDb, mutate, nextSequence } from '../database';
import type { CartLineRecord, CartRecord, OwnerKey } from '../types';
import { getNft } from './catalog';

export function getCart(owner: OwnerKey): CartRecord | undefined {
  return getDb().carts.find((cart) => cart.owner === owner);
}

function emptyCart(owner: OwnerKey): CartRecord {
  return {
    id: `cart-${nextSequence()}`,
    owner,
    lines: [],
    couponCode: null,
    version: 0,
    updatedAt: clock.iso(),
  };
}

/** Lê o carrinho do dono, criando um vazio na primeira vez. */
export function getOrCreateCart(owner: OwnerKey): CartRecord {
  return (
    getCart(owner) ??
    mutate((db) => {
      const cart = emptyCart(owner);
      db.carts.push(cart);
      return cart;
    })
  );
}

/** Altera o carrinho e incrementa a versão (a cotação depende dela). */
function changeCart(owner: OwnerKey, change: (cart: CartRecord) => void): CartRecord {
  const cart = getOrCreateCart(owner);
  return mutate(() => {
    change(cart);
    cart.version += 1;
    cart.updatedAt = clock.iso();
    return cart;
  });
}

/** Limite de compra de uma edição: estoque e máximo por pedido. */
export function editionLimit(nftId: string, editionId: EditionId) {
  const nft = getNft(nftId);
  if (!nft) throw new MockHttpError('NFT_NOT_FOUND');
  const edition = nft.editions.find((e) => e.id === editionId);
  if (!edition) {
    throw new MockHttpError('VALIDATION_ERROR', {
      fieldErrors: { editionId: ['Edição inexistente'] },
    });
  }
  return { nft, edition, limit: Math.min(edition.available, edition.maxPerOrder) };
}

function availabilityConflict(
  nftId: string,
  editionId: EditionId,
  limit: number,
  label: string,
): MockHttpError {
  if (limit === 0) {
    return new MockHttpError('EDITION_SOLD_OUT', { details: { nftId, editionId, available: 0 } });
  }
  return new MockHttpError('AVAILABILITY_CONFLICT', {
    message: `Você pode levar no máximo ${limit} ${limit === 1 ? 'unidade' : 'unidades'} da edição ${label}.`,
    fieldErrors: { quantity: [`Máximo de ${limit}`] },
    details: { nftId, editionId, available: limit },
  });
}

export function toCartResponse(cart: CartRecord): Cart {
  const items: CartItem[] = cart.lines.flatMap((line) => {
    const nft = getNft(line.nftId);
    const edition = nft?.editions.find((e) => e.id === line.editionId);
    if (!nft || !edition) return [];
    const issues: CartIssue[] = [];
    if (compare(nft.price, line.priceAtAdd) !== 0) {
      issues.push({
        code: 'PRICE_CHANGED',
        previousPrice: line.priceAtAdd,
        currentPrice: nft.price,
      });
    }
    if (edition.available === 0) issues.push({ code: 'EDITION_SOLD_OUT' });
    else if (line.quantity > edition.available) {
      issues.push({
        code: 'INSUFFICIENT_AVAILABILITY',
        requested: line.quantity,
        available: edition.available,
      });
    }
    return [
      {
        id: line.id,
        nftId: nft.id,
        editionId: edition.id,
        editionLabel: edition.label,
        quantity: line.quantity,
        unitPrice: nft.price,
        priceAtAdd: line.priceAtAdd,
        available: edition.available,
        maxPerOrder: edition.maxPerOrder,
        nft: { name: nft.name, tokenId: nft.tokenId, image: nft.image, version: nft.version },
        issues,
      },
    ];
  });
  const owner: Cart['owner'] = cart.owner.startsWith('user:')
    ? { type: 'user', userId: cart.owner.slice('user:'.length) }
    : { type: 'guest' };
  return {
    id: cart.id,
    owner,
    items,
    coupon: cart.couponCode ? { code: cart.couponCode } : null,
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    version: cart.version,
    updatedAt: cart.updatedAt,
  };
}

/** Mesma NFT + edição soma quantidade; respeita estoque e máximo por pedido. */
export function addCartItem(owner: OwnerKey, input: AddCartItemInput): CartRecord {
  const { nft, edition, limit } = editionLimit(input.nftId, input.editionId);
  const existing = getCart(owner)?.lines.find(
    (line) => line.nftId === nft.id && line.editionId === edition.id,
  );
  const quantity = (existing?.quantity ?? 0) + input.quantity;
  if (quantity > limit) throw availabilityConflict(nft.id, edition.id, limit, edition.label);

  return changeCart(owner, (cart) => {
    const line = cart.lines.find((l) => l.nftId === nft.id && l.editionId === edition.id);
    if (line) line.quantity = quantity;
    else {
      cart.lines.push({
        id: `line-${nextSequence()}`,
        nftId: nft.id,
        editionId: edition.id,
        quantity,
        priceAtAdd: nft.price,
      });
    }
  });
}

function findLine(owner: OwnerKey, lineId: string): CartLineRecord {
  const line = getCart(owner)?.lines.find((l) => l.id === lineId);
  if (!line) throw new MockHttpError('NOT_FOUND', { message: 'Item não está no carrinho.' });
  return line;
}

export function updateCartItem(owner: OwnerKey, lineId: string, quantity: number): CartRecord {
  const line = findLine(owner, lineId);
  const { edition, limit } = editionLimit(line.nftId, line.editionId);
  if (quantity > limit)
    throw availabilityConflict(line.nftId, line.editionId, limit, edition.label);
  return changeCart(owner, (cart) => {
    cart.lines.find((l) => l.id === lineId)!.quantity = quantity;
  });
}

export function removeCartItem(owner: OwnerKey, lineId: string): CartRecord {
  findLine(owner, lineId);
  return changeCart(owner, (cart) => {
    cart.lines = cart.lines.filter((l) => l.id !== lineId);
  });
}

export function applyCoupon(owner: OwnerKey, code: string): CartRecord {
  const evaluation = evaluateCoupon(code, getDb().coupons, clock.now());
  if (evaluation.status === 'invalid') {
    throw new MockHttpError('COUPON_INVALID', {
      fieldErrors: { code: ['Código promocional inválido'] },
    });
  }
  if (evaluation.status === 'expired') {
    throw new MockHttpError('COUPON_EXPIRED', { fieldErrors: { code: ['Este código expirou'] } });
  }
  return changeCart(owner, (cart) => {
    cart.couponCode = evaluation.coupon.code;
  });
}

export function removeCoupon(owner: OwnerKey): CartRecord {
  return changeCart(owner, (cart) => {
    cart.couponCode = null;
  });
}

/**
 * Login: junta o carrinho do visitante ao do usuário. Linhas iguais somam,
 * limitadas ao estoque; edições esgotadas ficam de fora. O carrinho do
 * visitante é descartado.
 */
export function mergeGuestCart(userOwner: OwnerKey, guestToken: string): CartRecord {
  const guestOwner: OwnerKey = `guest:${guestToken}`;
  const guest = getCart(guestOwner);
  const merged = changeCart(userOwner, (cart) => {
    for (const guestLine of guest?.lines ?? []) {
      const nft = getNft(guestLine.nftId);
      const edition = nft?.editions.find((e) => e.id === guestLine.editionId);
      if (!nft || !edition) continue;
      const limit = Math.min(edition.available, edition.maxPerOrder);
      const line = cart.lines.find((l) => l.nftId === nft.id && l.editionId === edition.id);
      if (line)
        line.quantity = Math.min(
          line.quantity + guestLine.quantity,
          Math.max(limit, line.quantity),
        );
      else if (limit > 0) {
        cart.lines.push({
          ...guestLine,
          id: `line-${nextSequence()}`,
          quantity: Math.min(guestLine.quantity, limit),
        });
      }
    }
    if (!cart.couponCode && guest?.couponCode) cart.couponCode = guest.couponCode;
  });
  mutate((db) => {
    db.carts = db.carts.filter((c) => c.owner !== guestOwner);
  });
  return merged;
}

/** Pedido confirmado: tira do carrinho só as quantidades compradas. */
export function removePurchased(
  owner: OwnerKey,
  purchased: Array<{ nftId: string; editionId: EditionId; quantity: number }>,
): void {
  if (!getCart(owner)) return;
  changeCart(owner, (cart) => {
    for (const item of purchased) {
      const line = cart.lines.find((l) => l.nftId === item.nftId && l.editionId === item.editionId);
      if (line) line.quantity -= item.quantity;
    }
    cart.lines = cart.lines.filter((l) => l.quantity > 0);
    cart.couponCode = null;
  });
}
