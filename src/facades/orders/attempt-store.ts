import { z } from 'zod';
import { CreateOrderInputSchema, type CreateOrderInput } from '@/contracts';
import { stableHash } from '@/lib/canonical';
import { createUuid } from '@/lib/ids';
import { CHECKOUT_STORAGE_PREFIX } from '../session/clear-private-session';

/**
 * Tentativa de pedido (SPEC-18): a chave de idempotência e o corpo enviados,
 * guardados antes do envio. Sobrevive a refresh e fechamento da aba, então a
 * mesma compra é recuperada (nunca recriada). Isolada por usuário.
 */
export interface CheckoutAttempt {
  idempotencyKey: string;
  payloadHash: string;
  payload: CreateOrderInput;
  /** Preenchido quando a resposta chega. */
  orderId: string | null;
  createdAt: string;
}

const AttemptSchema = z.object({
  idempotencyKey: z.string().min(1),
  payloadHash: z.string().min(1),
  payload: CreateOrderInputSchema,
  orderId: z.string().nullable(),
  createdAt: z.string(),
});

export const attemptKey = (userId: string) => `${CHECKOUT_STORAGE_PREFIX}attempt:${userId}`;

/** Hash canônico: independe da ordem das propriedades. */
export const payloadHash = (payload: CreateOrderInput): string => stableHash(payload);

export function readAttempt(userId: string): CheckoutAttempt | null {
  try {
    const raw = localStorage.getItem(attemptKey(userId));
    if (!raw) return null;
    const parsed = AttemptSchema.safeParse(JSON.parse(raw));
    return parsed.success ? (parsed.data as CheckoutAttempt) : null;
  } catch {
    return null;
  }
}

export function saveAttempt(userId: string, attempt: CheckoutAttempt): void {
  try {
    localStorage.setItem(attemptKey(userId), JSON.stringify(attempt));
  } catch {
    // Sem storage: a idempotência continua valendo enquanto a página estiver aberta.
  }
}

export function clearAttempt(userId: string): void {
  try {
    localStorage.removeItem(attemptKey(userId));
  } catch {
    // Nada a remover.
  }
}

/**
 * Tentativa para enviar este corpo: o mesmo corpo reusa a chave (reenvio,
 * timeout, refresh); corpo diferente (nova cotação, outra carteira ou rede)
 * gera chave nova.
 */
export function prepareAttempt(userId: string, payload: CreateOrderInput): CheckoutAttempt {
  const hash = payloadHash(payload);
  const current = readAttempt(userId);
  if (current && current.payloadHash === hash) return current;
  const attempt: CheckoutAttempt = {
    idempotencyKey: createUuid(),
    payloadHash: hash,
    payload,
    orderId: null,
    createdAt: new Date().toISOString(),
  };
  saveAttempt(userId, attempt);
  return attempt;
}

/** Pedido já criado e ainda acompanhado (o pagamento redireciona para ele). */
export function attemptOrderId(userId: string): string | null {
  return readAttempt(userId)?.orderId ?? null;
}
