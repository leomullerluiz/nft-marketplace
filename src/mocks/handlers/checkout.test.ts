import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CreateOrderInput, Quote } from '@/contracts';
import { eth } from '@/lib/eth';
import { api } from '@/services/api';
import { createHttpClient } from '@/services/http';
import { loginAs } from '@/test/mock-auth';
import { kurioMocks } from '../control/api';
import { getDb } from '../db/database';
import { processDueOrders } from '../db/repositories/orders';
import { activateScenario } from '../scenarios/runtime';

afterEach(() => vi.useRealTimers());

const KEY = '0b7f3d1e-8c0a-4c3b-9f6e-2d1a5b7c9e01';
const collector = { displayName: 'Ana Lima', username: 'ana', email: 'ana@kurio.dev' };

/** Ana com 2× Emerald Ape 1/50 no carrinho e a carteira principal conectada. */
async function readyToBuy(network: 'ethereum' | 'polygon' = 'ethereum') {
  await loginAs('ana');
  await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
  await api.wallets.connect('w-ana-primary', { network });
  const quote = await api.quotes.create({ network, purpose: 'review' });
  const input: CreateOrderInput = {
    quoteId: quote.id,
    quoteHash: quote.hash,
    walletId: 'w-ana-primary',
    network,
    collector,
  };
  return { quote, input };
}

const available = () =>
  getDb()
    .nfts.find((n) => n.id === 'emerald-ape-042')!
    .editions.find((e) => e.id === '1-50')!.available;

describe('POST /quotes', () => {
  it('cota o carrinho atual com cupom e taxa da rede', async () => {
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    await api.cart.applyCoupon({ code: 'KURIO10' });
    const quote = await api.quotes.create({ network: 'polygon' });
    expect(quote).toMatchObject({
      subtotal: '2.38',
      discount: '0.238',
      networkFee: '0.002',
      total: '2.144',
    });
    expect(Date.parse(quote.expiresAt) - Date.parse(quote.issuedAt)).toBe(120_000);
  });

  it('carrinho vazio → 422', async () => {
    await expect(api.quotes.create({ network: 'ethereum' })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Seu carrinho está vazio.',
    });
  });

  it('cenário price-change-checkout: a cotação da revisão vem com o preço novo (+10%) e emite nft.updated', async () => {
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
    activateScenario('price-change-checkout');
    const summary = await api.quotes.create({ network: 'ethereum' });
    expect(summary.subtotal).toBe('1.19');
    const review = await api.quotes.create({ network: 'ethereum', purpose: 'review' });
    expect(review.items[0]?.unitPrice).toBe('1.309');
    expect(review.issues).toContainEqual(
      expect.objectContaining({ code: 'PRICE_CHANGED', currentPrice: '1.309' }),
    );
    expect(kurioMocks.getState().events.at(-1)).toMatchObject({ type: 'nft.updated', version: 2 });
    // Só uma vez por ativação.
    expect(
      (await api.quotes.create({ network: 'ethereum', purpose: 'review' })).items[0]?.unitPrice,
    ).toBe('1.309');
  });

  it('cenário sold-out-checkout: a edição esgota na revisão', async () => {
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
    activateScenario('sold-out-checkout');
    const review = await api.quotes.create({ network: 'ethereum', purpose: 'review' });
    expect(review.issues).toContainEqual({
      code: 'EDITION_SOLD_OUT',
      nftId: 'emerald-ape-042',
      editionId: '1-50',
    });
  });
});

describe('POST /orders', () => {
  it('cria pedido pendente, reserva estoque e envia snapshot', async () => {
    const { quote, input } = await readyToBuy();
    const { order, replayed } = await api.orders.create(input, KEY);
    expect(replayed).toBe(false);
    expect(order).toMatchObject({ status: 'pending', total: quote.total, network: 'ethereum' });
    expect(order.items[0]).toMatchObject({
      name: 'Emerald Ape #042',
      quantity: 2,
      unitPrice: '1.19',
    });
    expect(order.txHash).toMatch(/^0x[0-9a-f]{64}$/);
    expect(available()).toBe(10);
  });

  it('mesma chave + mesmo corpo → mesmo pedido (Idempotent-Replayed); um só pedido no banco', async () => {
    const { input } = await readyToBuy();
    const first = await api.orders.create(input, KEY);
    const second = await api.orders.create(input, KEY);
    expect(second.replayed).toBe(true);
    expect(second.order.id).toBe(first.order.id);
    expect(getDb().orders).toHaveLength(1);
    expect(available()).toBe(10);
  });

  it('mesma chave + corpo diferente → 409 IDEMPOTENCY_CONFLICT', async () => {
    const { input } = await readyToBuy();
    await api.orders.create(input, KEY);
    await expect(api.orders.create({ ...input, note: 'outra' }, KEY)).rejects.toMatchObject({
      code: 'IDEMPOTENCY_CONFLICT',
      status: 409,
    });
  });

  it('sem chave de idempotência → 400', async () => {
    const { input } = await readyToBuy();
    await expect(api.orders.create(input, 'nao-e-uuid')).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });

  it('preço mudou depois da revisão → 409 QUOTE_OUTDATED com a nova cotação', async () => {
    const { input } = await readyToBuy();
    kurioMocks.nft.update('emerald-ape-042', { price: eth('1.31') });
    const error = await api.orders.create(input, KEY).catch((e) => e);
    expect(error).toMatchObject({ code: 'QUOTE_OUTDATED', status: 409 });
    expect((error.details.quote as Quote).subtotal).toBe('2.62');
    expect(getDb().orders).toHaveLength(0);
  });

  it('edição esgotou → QUOTE_OUTDATED (a nova cotação mostra o bloqueio)', async () => {
    const { input } = await readyToBuy();
    kurioMocks.nft.update('emerald-ape-042', { editions: [{ id: '1-50', available: 0 }] });
    const error = await api.orders.create(input, KEY).catch((e) => e);
    expect(error.code).toBe('QUOTE_OUTDATED');
    expect((error.details.quote as Quote).issues).toContainEqual(
      expect.objectContaining({ code: 'EDITION_SOLD_OUT' }),
    );
  });

  it('cotação reconfirmada mas ainda bloqueada → 409 AVAILABILITY_CONFLICT', async () => {
    await readyToBuy();
    kurioMocks.nft.update('emerald-ape-042', { editions: [{ id: '1-50', available: 1 }] });
    const blocked = await api.quotes.create({ network: 'ethereum' });
    await expect(
      api.orders.create(
        {
          quoteId: blocked.id,
          quoteHash: blocked.hash,
          walletId: 'w-ana-primary',
          network: 'ethereum',
          collector,
        },
        KEY,
      ),
    ).rejects.toMatchObject({ code: 'AVAILABILITY_CONFLICT' });
  });

  it('cotação vencida → 410 QUOTE_EXPIRED', async () => {
    const { input } = await readyToBuy();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 121_000);
    await expect(api.orders.create(input, KEY)).rejects.toMatchObject({
      code: 'QUOTE_EXPIRED',
      status: 410,
    });
  });

  it('carteira desconectada ou em outra rede → 409 WALLET_DISCONNECTED', async () => {
    const { input } = await readyToBuy();
    await api.wallets.disconnect('w-ana-primary');
    await expect(api.orders.create(input, KEY)).rejects.toMatchObject({
      code: 'WALLET_DISCONNECTED',
    });
    await api.wallets.connect('w-ana-primary', { network: 'polygon' });
    await expect(api.orders.create(input, KEY)).rejects.toMatchObject({
      code: 'WALLET_DISCONNECTED',
    });
  });

  it('carteira de outro usuário → 422', async () => {
    const { input } = await readyToBuy();
    await expect(
      api.orders.create({ ...input, walletId: 'w-bruno-primary' }, KEY),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: { walletId: ['Carteira não encontrada'] },
    });
  });

  it('cenário order-timeout: grava o pedido, a 1ª resposta não chega; a retentativa recupera o mesmo', async () => {
    const { input } = await readyToBuy();
    activateScenario('order-timeout');
    // Cliente com timeout curto e adaptador fetch (o XHR do MSW em Node ignora timeout).
    const client = createHttpClient({
      timeout: 50,
      adapter: 'fetch',
      baseURL: `${location.origin}/api`,
    });
    await expect(
      client.post('/orders', input, {
        headers: {
          'Idempotency-Key': KEY,
          Authorization: `Bearer ${getDb().sessions.at(-1)!.token}`,
        },
      }),
    ).rejects.toMatchObject({ code: 'TIMEOUT' });
    expect(getDb().orders).toHaveLength(1);
    const retry = await api.orders.create(input, KEY);
    expect(retry.replayed).toBe(true);
    expect(getDb().orders).toHaveLength(1);
  });
});

describe('pagamento', () => {
  it('confirmado: evento order.updated, carrinho perde só o que foi comprado', async () => {
    const { input } = await readyToBuy();
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 }); // 3 no carrinho, compra de 2
    const quote = await api.quotes.create({ network: 'ethereum' });
    const { order } = await api.orders.create(
      { ...input, quoteId: quote.id, quoteHash: quote.hash },
      KEY,
    );
    expect(order.items[0]?.quantity).toBe(3);
  });

  it('agenda: o pedido resolve quando o tempo do cenário passa (também após refresh)', async () => {
    const { input } = await readyToBuy();
    const { order } = await api.orders.create(input, KEY);
    vi.useFakeTimers({ toFake: ['Date'] });
    expect(processDueOrders()).toBe(0);
    vi.setSystemTime(Date.now() + 3001);
    expect(processDueOrders()).toBe(1);
    const confirmed = await api.orders.getById(order.id);
    expect(confirmed).toMatchObject({ status: 'confirmed', version: 2 });
    expect((await api.cart.get()).items).toEqual([]);
    expect(kurioMocks.getState().events.at(-1)).toMatchObject({
      type: 'order.updated',
      audience: { scope: 'user', userId: 'u-ana' },
      data: { status: 'confirmed' },
    });
  });

  it('confirmado remove só as quantidades compradas', async () => {
    await loginAs('ana');
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
    await api.wallets.connect('w-ana-primary', { network: 'ethereum' });
    const quote = await api.quotes.create({ network: 'ethereum' });
    const { order } = await api.orders.create(
      {
        quoteId: quote.id,
        quoteHash: quote.hash,
        walletId: 'w-ana-primary',
        network: 'ethereum',
        collector,
      },
      KEY,
    );
    // Depois do pedido, mais 1 unidade entra no carrinho: ela deve ficar.
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
    kurioMocks.orders.resolve(order.id, 'confirmed');
    expect((await api.cart.get()).items[0]?.quantity).toBe(1);
  });

  it('recusado (payment-rejected): devolve estoque, mantém o carrinho, motivo no pedido', async () => {
    activateScenario('payment-rejected');
    const { input } = await readyToBuy();
    const { order } = await api.orders.create(input, KEY);
    expect(available()).toBe(10);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 3001);
    processDueOrders();
    expect(await api.orders.getById(order.id)).toMatchObject({
      status: 'rejected',
      failureReason: 'Saldo insuficiente na carteira',
    });
    expect(available()).toBe(12);
    expect((await api.cart.get()).items[0]?.quantity).toBe(2);
  });

  it('confirmado e recusado são terminais', async () => {
    const { input } = await readyToBuy();
    const { order } = await api.orders.create(input, KEY);
    kurioMocks.orders.resolve(order.id, 'confirmed');
    kurioMocks.orders.resolve(order.id, 'rejected');
    expect(await api.orders.getById(order.id)).toMatchObject({ status: 'confirmed', version: 2 });
  });

  it('pedido de outro usuário → 403; inexistente → 404; lista por status', async () => {
    const { input } = await readyToBuy();
    const { order } = await api.orders.create(input, KEY);
    expect(await api.orders.list({ status: 'pending' })).toHaveLength(1);
    expect(await api.orders.list({ status: 'confirmed' })).toHaveLength(0);
    await expect(api.orders.getById('order-9999')).rejects.toMatchObject({
      code: 'ORDER_NOT_FOUND',
    });
    await loginAs('bruno');
    await expect(api.orders.getById(order.id)).rejects.toMatchObject({
      code: 'FORBIDDEN',
      status: 403,
    });
  });

  it('cenário forbidden: 403 até no próprio pedido', async () => {
    const { input } = await readyToBuy();
    const { order } = await api.orders.create(input, KEY);
    activateScenario('forbidden');
    await expect(api.orders.getById(order.id)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
