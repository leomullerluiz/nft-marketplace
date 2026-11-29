import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import type { CreateOrderInput, Order } from '@/contracts';
import { env } from '@/lib/env';
import { api } from '@/services/api';
import { AppError, normalizeError } from '@/services/http';
import { useSessionUserId } from '../cart/use-cart-scope';
import {
  clearAttempt,
  prepareAttempt,
  readAttempt,
  saveAttempt,
  type CheckoutAttempt,
} from './attempt-store';
import { orderKeys } from './order.queries';

/** Retentativas automáticas após timeout/queda de rede (mesma chave e corpo). */
export const ORDER_RETRY_DELAYS_MS = [1000, 2000, 4000] as const;

export type CreateOrderPhase = 'idle' | 'sending' | 'verifying' | 'failed';

export interface CreateOrderFacade {
  /** Envia (ou reenvia) com idempotência: corpos iguais nunca viram duas compras. */
  submit(payload: CreateOrderInput): Promise<Order>;
  /** Reenvia a tentativa salva sem resposta (refresh, "Tentar novamente"). */
  resume(): Promise<Order | null>;
  /** Existe tentativa salva ainda sem pedido. */
  hasPendingAttempt(): boolean;
  phase: CreateOrderPhase;
  error: AppError | null;
}

const TRANSIENT = new Set(['TIMEOUT', 'NETWORK_ERROR']);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Timeout próprio (abort): vale em qualquer adaptador e responde ao relógio
 * dos testes. O pedido pode ter sido gravado mesmo sem resposta; a retentativa
 * com a mesma chave recupera o resultado.
 */
async function createWithTimeout(attempt: CheckoutAttempt) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, env.VITE_HTTP_TIMEOUT_MS);
  try {
    return await api.orders.create(attempt.payload, attempt.idempotencyKey, {
      signal: controller.signal,
    });
  } catch (cause) {
    if (timedOut) throw new AppError({ code: 'TIMEOUT', cause });
    throw cause;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Criação do pedido (SPEC-18): tentativa persistida antes do envio, clique
 * repetido = mesma promise, timeout/queda → "Verificando seu pedido…" com 3
 * retentativas (1s/2s/4s) e, esgotadas, "Tentar novamente" com a mesma chave.
 */
export function useCreateOrder(): CreateOrderFacade {
  const queryClient = useQueryClient();
  const userId = useSessionUserId() ?? 'visitante';
  const [phase, setPhase] = useState<CreateOrderPhase>('idle');
  const [error, setError] = useState<AppError | null>(null);
  const inFlight = useRef<Promise<Order> | null>(null);

  const send = (attempt: CheckoutAttempt, initial: CreateOrderPhase): Promise<Order> => {
    if (inFlight.current) return inFlight.current;
    const run = (async () => {
      setPhase(initial);
      setError(null);
      for (let retry = 0; ; retry += 1) {
        try {
          const { order } = await createWithTimeout(attempt);
          saveAttempt(userId, { ...attempt, orderId: order.id });
          queryClient.setQueryData(orderKeys.detail(userId, order.id), order);
          setPhase('idle');
          return order;
        } catch (cause) {
          const failure = normalizeError(cause);
          if (!TRANSIENT.has(failure.code)) {
            // Sessão expirada: a tentativa fica para recuperar após o login.
            if (!failure.isAuth()) clearAttempt(userId);
            setPhase('idle');
            setError(failure);
            throw failure;
          }
          const wait = ORDER_RETRY_DELAYS_MS[retry];
          if (wait === undefined) {
            setPhase('failed');
            setError(failure);
            throw failure;
          }
          setPhase('verifying');
          await sleep(wait);
        }
      }
    })().finally(() => {
      inFlight.current = null;
    });
    inFlight.current = run;
    return run;
  };

  return {
    submit: (payload) => send(prepareAttempt(userId, payload), 'sending'),
    async resume() {
      const attempt = readAttempt(userId);
      if (!attempt || attempt.orderId) return null;
      return send(attempt, 'verifying');
    },
    hasPendingAttempt: () => {
      const attempt = readAttempt(userId);
      return attempt !== null && attempt.orderId === null;
    },
    phase,
    error,
  };
}
