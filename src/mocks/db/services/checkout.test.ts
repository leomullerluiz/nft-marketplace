/**
 * Fluxo de compra no servidor simulado (SPEC-18): o que sai do carrinho na
 * confirmação, o que volta na recusa e o recibo como snapshot.
 */
import { describe, expect, it } from 'vitest';
import type { CreateOrderInput } from '@/contracts';
import { eth } from '@/lib/eth';
import { getDb } from '../database';
import { addCartItem, getCart } from '../repositories/carts';
import { getNft, updateNft } from '../repositories/catalog';
import { createOrder, findOrder, resolveOrder } from '../repositories/orders';
import { createQuote } from '../repositories/quotes';
import { connectWallet } from '../repositories/wallets';

const OWNER = 'user:u-ana' as const;
const KEY = '9b2f4c1e-7a3d-4e8b-9c0f-1a2b3c4d5e6f';

const ana = () => getDb().users.find((user) => user.id === 'u-ana')!;
const available = () =>
  getNft('emerald-ape-042')!.editions.find((edition) => edition.id === '1-50')!.available;
const linesOf = () =>
  getCart(OWNER)!.lines.map((line) => [line.nftId, line.editionId, line.quantity]);

/** Ana compra o carrinho atual (pedido pendente). */
function buy() {
  connectWallet('u-ana', 'w-ana-primary', 'ethereum');
  const quote = createQuote(OWNER, 'ethereum');
  const input: CreateOrderInput = {
    quoteId: quote.id,
    quoteHash: quote.hash,
    walletId: 'w-ana-primary',
    network: 'ethereum',
    collector: { displayName: 'Ana Lima', username: 'ana', email: 'ana@kurio.dev' },
  };
  return createOrder(ana(), input, KEY).order;
}

describe('compra no servidor simulado', () => {
  it('confirmação tira só as quantidades compradas; o que entrou depois fica', () => {
    addCartItem(OWNER, { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    const order = buy();
    // Depois da cotação: mais 1 unidade da mesma edição e outro NFT.
    addCartItem(OWNER, { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
    addCartItem(OWNER, { nftId: 'emerald-ape-042', editionId: 'open', quantity: 1 });

    resolveOrder(order.id, 'confirmed');
    expect(linesOf()).toEqual([
      ['emerald-ape-042', '1-50', 1],
      ['emerald-ape-042', 'open', 1],
    ]);
  });

  it('recusa devolve o estoque reservado e não mexe no carrinho', () => {
    addCartItem(OWNER, { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    const before = available();
    const order = buy();
    expect(available()).toBe(before - 2);

    resolveOrder(order.id, 'rejected', 'Saldo insuficiente na carteira');
    expect(available()).toBe(before);
    expect(linesOf()).toEqual([['emerald-ape-042', '1-50', 2]]);
    expect(findOrder(order.id)!.order).toMatchObject({
      status: 'rejected',
      failureReason: 'Saldo insuficiente na carteira',
    });
  });

  it('o pedido é um snapshot: preço novo no catálogo não muda o recibo', () => {
    addCartItem(OWNER, { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    const order = buy();
    resolveOrder(order.id, 'confirmed');
    updateNft('emerald-ape-042', { price: eth('9.99') });
    expect(findOrder(order.id)!.order).toMatchObject({
      items: [{ unitPrice: '1.19', lineTotal: '2.38' }],
      total: order.total,
    });
  });

  it('terminal não muda: confirmar depois de recusado é ignorado', () => {
    addCartItem(OWNER, { nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
    const order = buy();
    resolveOrder(order.id, 'rejected');
    resolveOrder(order.id, 'confirmed');
    expect(findOrder(order.id)!.order).toMatchObject({ status: 'rejected', version: 2 });
  });
});
