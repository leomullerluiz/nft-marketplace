/**
 * Pedidos do servidor simulado (SPEC-18):
 * - criação idempotente (mesma chave + mesmo corpo → mesmo pedido; corpo
 *   diferente → 409 IDEMPOTENCY_CONFLICT);
 * - revalidação da cotação (preço, estoque, cupom, taxa) antes de criar;
 * - estoque reservado na criação e devolvido se o pagamento for recusado;
 * - pagamento resolvido pela agenda (`resolveAt`), que sobrevive a refresh;
 * - confirmado e recusado são terminais.
 */
import type { CreateOrderInput, Order, OrderStatus } from '@/contracts';
import { currentScenario } from '../../scenarios/runtime';
import { publish } from '../../socket/broadcaster';
import { orderUpdatedEvent } from '../../socket/events';
import { clock } from '../../utils/clock';
import { MockHttpError } from '../../utils/http-error';
import { canonicalJson, createRandom, stableHash } from '../../utils/random';
import { getDb, mutate, nextSequence } from '../database';
import type { OrderRecord, OwnerKey, UserRecord } from '../types';
import { removePurchased } from './carts';
import { adjustAvailability, getNft } from './catalog';
import { createQuote, findQuote, hasBlockingIssues } from './quotes';
import { connectionOf, findWallet } from './wallets';

const timers = new Map<string, ReturnType<typeof setTimeout>>();

export type CreateOrderResult = { order: Order; replayed: boolean };

/** Hash do corpo canônico: detecta reuso da chave com outro conteúdo. */
export function payloadHash(input: CreateOrderInput): string {
  return stableHash(canonicalJson(input));
}

export function createOrder(
  user: UserRecord,
  input: CreateOrderInput,
  idempotencyKey: string,
): CreateOrderResult {
  const hash = payloadHash(input);
  const previous = getDb().orders.find(
    (o) => o.userId === user.id && o.idempotencyKey === idempotencyKey,
  );
  if (previous) {
    if (previous.payloadHash !== hash) throw new MockHttpError('IDEMPOTENCY_CONFLICT');
    return { order: structuredClone(previous.order), replayed: true };
  }

  const owner: OwnerKey = `user:${user.id}`;
  const wallet = findWallet(user.id, input.walletId);
  if (!wallet) {
    throw new MockHttpError('VALIDATION_ERROR', {
      fieldErrors: { walletId: ['Carteira não encontrada'] },
    });
  }
  const connection = connectionOf(user.id, wallet.id);
  if (!connection || connection.network !== input.network) {
    throw new MockHttpError('WALLET_DISCONNECTED', {
      message: 'Conecte a carteira na rede escolhida para confirmar.',
    });
  }

  const reviewed = findQuote(owner, input.quoteId);
  if (reviewed && Date.parse(reviewed.expiresAt) <= clock.now()) {
    throw new MockHttpError('QUOTE_EXPIRED', {
      details: { quote: createQuote(owner, input.network) },
    });
  }
  // Revalida tudo contra o estado atual: qualquer diferença exige nova confirmação.
  const fresh = createQuote(owner, input.network);
  if (!reviewed || reviewed.hash !== input.quoteHash || fresh.hash !== input.quoteHash) {
    throw new MockHttpError('QUOTE_OUTDATED', { details: { quote: fresh } });
  }
  if (hasBlockingIssues(fresh)) {
    throw new MockHttpError('AVAILABILITY_CONFLICT', { details: { quote: fresh } });
  }

  const sequence = nextSequence();
  const now = clock.now();
  const random = createRandom(sequence);
  const { payment } = currentScenario();
  const order: Order = {
    id: `order-${String(sequence).padStart(4, '0')}`,
    number: `KUR-${String(sequence).padStart(6, '0')}`,
    status: 'pending',
    version: 1,
    createdAt: new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
    network: input.network,
    wallet: {
      id: wallet.id,
      label: wallet.label,
      provider: wallet.provider,
      address: wallet.address,
    },
    items: fresh.items.map((item) => ({
      nftId: item.nftId,
      editionId: item.editionId,
      editionLabel: item.editionLabel,
      name: item.name,
      tokenId: getNft(item.nftId)!.tokenId,
      image: getNft(item.nftId)!.image,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
    subtotal: fresh.subtotal,
    discount: fresh.discount,
    coupon:
      fresh.coupon?.status === 'applied'
        ? { code: fresh.coupon.code, amount: fresh.coupon.amount }
        : null,
    networkFee: fresh.networkFee,
    total: fresh.total,
    txHash: `0x${random.hex(64)}`,
    failureReason: null,
  };

  const record: OrderRecord = {
    order,
    userId: user.id,
    idempotencyKey,
    payloadHash: hash,
    resolveAt: now + payment.afterMs,
    plannedOutcome: payment.outcome,
    plannedReason: payment.reason ?? null,
  };
  mutate((db) => {
    db.orders.push(record);
  });
  for (const item of order.items) adjustAvailability(item.nftId, item.editionId, -item.quantity);
  scheduleResolution(record);
  return { order: structuredClone(order), replayed: false };
}

export function findOrder(id: string): OrderRecord | undefined {
  return getDb().orders.find((o) => o.order.id === id);
}

export function listOrders(userId: string, status?: OrderStatus): Order[] {
  return getDb()
    .orders.filter((o) => o.userId === userId && (!status || o.order.status === status))
    .map((o) => structuredClone(o.order));
}

/**
 * Resolve o pagamento. Ignora pedidos já terminais. Confirmado: tira do
 * carrinho as quantidades compradas. Recusado: devolve o estoque.
 */
export function resolveOrder(
  id: string,
  outcome?: 'confirmed' | 'rejected',
  reason?: string,
): Order | undefined {
  const record = findOrder(id);
  if (!record || record.order.status !== 'pending') return record?.order;
  const final = outcome ?? record.plannedOutcome;
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);

  mutate(() => {
    record.order.status = final;
    record.order.version += 1;
    record.order.updatedAt = clock.iso();
    if (final === 'rejected') {
      record.order.failureReason =
        reason ?? record.plannedReason ?? 'Pagamento recusado pela carteira';
    }
  });
  if (final === 'confirmed') removePurchased(`user:${record.userId}`, record.order.items);
  else
    for (const item of record.order.items)
      adjustAvailability(item.nftId, item.editionId, item.quantity);
  publish(orderUpdatedEvent(record.order, record.userId));
  return record.order;
}

/** Resolve os pedidos vencidos na agenda (também após refresh). */
export function processDueOrders(now = clock.now()): number {
  const due = getDb().orders.filter((o) => o.order.status === 'pending' && o.resolveAt <= now);
  for (const record of due) resolveOrder(record.order.id);
  return due.length;
}

function scheduleResolution(record: OrderRecord): void {
  const wait = Math.max(0, record.resolveAt - clock.now());
  timers.set(
    record.order.id,
    setTimeout(() => resolveOrder(record.order.id), wait),
  );
}

/** Após carregar o banco (refresh): reagenda os pendentes. */
export function rescheduleOrders(): void {
  for (const record of getDb().orders) {
    if (record.order.status === 'pending') scheduleResolution(record);
  }
}

export function clearOrderTimers(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
}
