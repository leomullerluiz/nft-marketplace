import { describe, expect, it } from 'vitest';
import type { CreateOrderInput } from '@/contracts';
import {
  attemptKey,
  attemptOrderId,
  clearAttempt,
  payloadHash,
  prepareAttempt,
  readAttempt,
  saveAttempt,
} from './attempt-store';

const payload: CreateOrderInput = {
  quoteId: 'quote-1',
  quoteHash: 'qh_12345678',
  walletId: 'w-ana-primary',
  network: 'ethereum',
  collector: { displayName: 'Ana Lima', username: 'ana', email: 'ana@kurio.dev' },
};

describe('attempt-store', () => {
  it('mesmo corpo → mesma chave; corpo diferente → chave nova', () => {
    const first = prepareAttempt('u-ana', payload);
    expect(prepareAttempt('u-ana', structuredClone(payload)).idempotencyKey).toBe(
      first.idempotencyKey,
    );
    const other = prepareAttempt('u-ana', { ...payload, quoteId: 'quote-2' });
    expect(other.idempotencyKey).not.toBe(first.idempotencyKey);
    expect(readAttempt('u-ana')).toEqual(other);
  });

  it('hash canônico independe da ordem das propriedades', () => {
    const reordered = {
      collector: { email: 'ana@kurio.dev', username: 'ana', displayName: 'Ana Lima' },
      network: 'ethereum',
      walletId: 'w-ana-primary',
      quoteHash: 'qh_12345678',
      quoteId: 'quote-1',
    } as CreateOrderInput;
    expect(payloadHash(reordered)).toBe(payloadHash(payload));
    expect(payloadHash({ ...payload, network: 'polygon' })).not.toBe(payloadHash(payload));
  });

  it('isolada por usuário', () => {
    const ana = prepareAttempt('u-ana', payload);
    expect(readAttempt('u-bruno')).toBeNull();
    expect(prepareAttempt('u-bruno', payload).idempotencyKey).not.toBe(ana.idempotencyKey);
    expect(localStorage.getItem(attemptKey('u-ana'))).toContain(ana.idempotencyKey);
  });

  it('pedido criado fica na tentativa até ser limpa', () => {
    const attempt = prepareAttempt('u-ana', payload);
    expect(attemptOrderId('u-ana')).toBeNull();
    saveAttempt('u-ana', { ...attempt, orderId: 'order-0001' });
    expect(attemptOrderId('u-ana')).toBe('order-0001');
    // Reenvio do mesmo corpo continua com a mesma chave (e o pedido já conhecido).
    expect(prepareAttempt('u-ana', payload)).toMatchObject({
      idempotencyKey: attempt.idempotencyKey,
      orderId: 'order-0001',
    });
    clearAttempt('u-ana');
    expect(readAttempt('u-ana')).toBeNull();
  });

  it('conteúdo corrompido é ignorado', () => {
    localStorage.setItem(attemptKey('u-ana'), '{"quebrado":');
    expect(readAttempt('u-ana')).toBeNull();
  });
});
