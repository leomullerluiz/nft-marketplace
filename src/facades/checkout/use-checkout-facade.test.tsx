import { act, waitFor } from '@testing-library/react';
import { delay, http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NftUpdatedEvent } from '@/contracts';
import { eth } from '@/lib/eth';
import { kurioMocks } from '@/mocks/control/api';
import { activateScenario } from '@/mocks/scenarios/runtime';
import type { RealtimeClient } from '@/realtime';
import { api } from '@/services/api';
import { sampleNftUpdatedEvent } from '@/test/contract-samples';
import { loginAs } from '@/test/mock-auth';
import { server } from '@/test/msw-server';
import { renderHookWithProviders } from '@/test/render';
import { readAttempt } from '../orders/attempt-store';
import { createChangeFeed, type RealtimeRuntime } from '../realtime';
import { BLOCK_REASONS } from './can-confirm';
import { checkoutDraftKey, DRAFT_DEBOUNCE_MS } from './checkout-draft';
import { CHECKOUT_MESSAGES, useCheckoutFacade } from './use-checkout-facade';

/** Tempo real falso: guarda os assinantes e permite emitir eventos. */
function fakeRealtime() {
  const handlers = new Set<(event: NftUpdatedEvent) => void>();
  const client = {
    subscribe: (_type: string, handler: (event: NftUpdatedEvent) => void) => {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
  } as unknown as RealtimeClient;
  const runtime: RealtimeRuntime = { client, changes: createChangeFeed() };
  return {
    runtime,
    emit: (event: NftUpdatedEvent) => handlers.forEach((handler) => handler(event)),
  };
}

async function setup(user: 'ana' | 'bruno' = 'ana', realtime?: RealtimeRuntime) {
  const auth = await loginAs(user);
  await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
  const utils = await renderHookWithProviders(() => useCheckoutFacade(), {
    session: { token: auth.session.token, user: auth.user },
    realtime,
  });
  await waitFor(() => expect(utils.result.current.quote.view).toBe('success'));
  await waitFor(() => expect(utils.result.current.form.getValues('email')).toBe(auth.user.email));
  return { ...utils, auth };
}

type Result = Awaited<ReturnType<typeof setup>>['result'];

async function connectAndReview(result: Result) {
  await waitFor(() => expect(result.current.selectedWalletId).toBe('w-ana-primary'));
  await act(() => result.current.connect());
  expect(result.current.isConnected).toBe(true);
  let outcome = '';
  await act(async () => {
    outcome = await result.current.openReview();
  });
  expect(outcome).toBe('opened');
  await waitFor(() => expect(result.current.review.quote).not.toBeNull());
}

const reviewQuoteCalls = (spy: { mock: { calls: Array<[{ purpose?: string }, ...unknown[]]> } }) =>
  spy.mock.calls.filter(([input]) => input.purpose === 'review').length;

afterEach(() => {
  vi.useRealTimers();
});

describe('useCheckoutFacade', () => {
  it('pré-preenche com o perfil; carteira principal e a rede dela por padrão', async () => {
    const { result } = await setup();
    expect(result.current.form.getValues()).toMatchObject({
      displayName: 'Ana Lima',
      username: 'ana',
      email: 'ana@kurio.dev',
    });
    await waitFor(() => expect(result.current.selectedWalletId).toBe('w-ana-primary'));
    expect(result.current.network).toBe('ethereum');
    act(() => result.current.selectWallet('w-ana-secondary'));
    expect(result.current.network).toBe('polygon');
    expect(result.current.networks).toEqual(['ethereum', 'polygon']);
  });

  it('perfil que chega depois não apaga o que já foi digitado', async () => {
    server.use(
      http.get('*/me/profile', async () => {
        await delay(150);
        return undefined;
      }),
    );
    const auth = await loginAs('ana');
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
    const { result } = await renderHookWithProviders(() => useCheckoutFacade(), {
      session: { token: auth.session.token, user: auth.user },
    });
    act(() => {
      result.current.form.setValue('note', 'Para a coleção');
      result.current.form.setValue('displayName', 'Ana L.');
    });
    await waitFor(() => expect(result.current.form.getValues('email')).toBe('ana@kurio.dev'));
    expect(result.current.form.getValues()).toMatchObject({
      displayName: 'Ana L.',
      note: 'Para a coleção',
      username: 'ana',
    });
  });

  it('formulário inválido: não cota e foca o primeiro erro', async () => {
    const spy = vi.spyOn(api.quotes, 'create');
    const { result } = await setup();
    act(() => result.current.form.setValue('displayName', ''));
    let outcome = '';
    await act(async () => {
      outcome = await result.current.openReview();
    });
    expect(outcome).toBe('invalid-form');
    expect(result.current.form.getFieldState('displayName').error).toBeDefined();
    expect(reviewQuoteCalls(spy)).toBe(0);
    expect(result.current.step).toBe('editing');
    spy.mockRestore();
  });

  it('sem carteira conectada: não abre a revisão e explica', async () => {
    const { result } = await setup();
    await waitFor(() => expect(result.current.selectedWalletId).toBe('w-ana-primary'));
    let outcome = '';
    await act(async () => {
      outcome = await result.current.openReview();
    });
    expect(outcome).toBe('disconnected');
    expect(result.current.walletError).toBe(CHECKOUT_MESSAGES.disconnected);
    expect(result.current.blockReason).toBe(BLOCK_REASONS.notReviewing);
  });

  it('revisão sem mudanças: pode confirmar; trocar de rede desconecta', async () => {
    const spy = vi.spyOn(api.quotes, 'create');
    const { result } = await setup();
    await connectAndReview(result);
    expect(reviewQuoteCalls(spy)).toBe(1);
    expect(result.current.review.changes).toEqual([]);
    expect(result.current.canConfirm).toBe(true);
    expect(result.current.review.expiresInMs).toBeGreaterThan(100_000);
    act(() => result.current.review.close());
    act(() => result.current.setNetwork('polygon'));
    expect(result.current.isConnected).toBe(false);
    spy.mockRestore();
  });

  it('cotação da revisão diferente da vista: mudanças e confirmação só após aceitar', async () => {
    const { result } = await setup();
    activateScenario('price-change-checkout');
    await connectAndReview(result);
    expect(result.current.review.changes).toEqual([
      expect.objectContaining({ kind: 'price', before: '1.19', after: '1.309' }),
      expect.objectContaining({ kind: 'total' }),
    ]);
    expect(result.current.canConfirm).toBe(false);
    expect(result.current.blockReason).toBe(BLOCK_REASONS.changes);
    act(() => result.current.review.acknowledge());
    expect(result.current.canConfirm).toBe(true);
  });

  it('edição esgota na revisão: bloqueio que só se resolve no carrinho', async () => {
    const { result } = await setup();
    activateScenario('sold-out-checkout');
    await connectAndReview(result);
    expect(result.current.review.hasBlockingIssues).toBe(true);
    act(() => result.current.review.acknowledge());
    expect(result.current.canConfirm).toBe(false);
    expect(result.current.blockReason).toBe(BLOCK_REASONS.blocking);
  });

  it('nft.updated durante a revisão: desatualiza; "Atualizar valores" gera novo diff', async () => {
    const realtime = fakeRealtime();
    const { result } = await setup('ana', realtime.runtime);
    await connectAndReview(result);
    const issuedAt = Date.parse(result.current.review.quote!.issuedAt);

    // Evento anterior à cotação (o próprio cenário, por exemplo) não desatualiza.
    act(() =>
      realtime.emit(sampleNftUpdatedEvent({ occurredAt: new Date(issuedAt - 1).toISOString() })),
    );
    expect(result.current.review.isStale).toBe(false);

    kurioMocks.nft.update('emerald-ape-042', { price: eth('1.31') });
    act(() =>
      realtime.emit(sampleNftUpdatedEvent({ occurredAt: new Date(issuedAt + 1).toISOString() })),
    );
    expect(result.current.review.isStale).toBe(true);
    expect(result.current.canConfirm).toBe(false);
    expect(result.current.blockReason).toBe(BLOCK_REASONS.stale);

    await act(() => result.current.review.refresh());
    expect(result.current.review.isStale).toBe(false);
    expect(result.current.review.changes[0]).toMatchObject({
      kind: 'price',
      before: '1.19',
      after: '1.31',
    });
    expect(result.current.canConfirm).toBe(false);
    act(() => result.current.review.acknowledge());
    expect(result.current.canConfirm).toBe(true);
  });

  it('cotação vencida pelo relógio bloqueia até atualizar', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result } = await setup();
    await connectAndReview(result);
    await act(() => vi.advanceTimersByTimeAsync(2 * 60_000 + 1000));
    expect(result.current.review.isExpired).toBe(true);
    expect(result.current.blockReason).toBe(BLOCK_REASONS.expired);
    await act(() => result.current.review.refresh());
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(result.current.review.isExpired).toBe(false);
    expect(result.current.canConfirm).toBe(true);
  });

  it('confirmar: cria o pedido pendente e guarda a tentativa; cliques repetidos = 1 envio', async () => {
    const spy = vi.spyOn(api.orders, 'create');
    const { result, auth } = await setup();
    await connectAndReview(result);
    await new Promise((resolve) => setTimeout(resolve, DRAFT_DEBOUNCE_MS + 50));
    let orders: Array<{ id: string } | null> = [];
    await act(async () => {
      orders = await Promise.all([result.current.confirm(), result.current.confirm()]);
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(orders[0]).toMatchObject({ status: 'pending' });
    expect(orders[1]).toBe(orders[0]);
    expect(spy.mock.calls[0]![0]).toMatchObject({
      walletId: 'w-ana-primary',
      network: 'ethereum',
      collector: { displayName: 'Ana Lima', username: 'ana', email: 'ana@kurio.dev' },
    });
    // Rascunho fica até a confirmação (recusa → "Tentar novamente" volta com os dados).
    expect(sessionStorage.getItem(checkoutDraftKey(auth.user.id))).not.toBeNull();
    expect(readAttempt(auth.user.id)).toMatchObject({ orderId: orders[0]!.id });
    spy.mockRestore();
  });

  it('servidor recusa por cotação desatualizada: volta à revisão com a nova e exige aceite', async () => {
    const { result } = await setup();
    await connectAndReview(result);
    // Mudança sem evento (ex.: socket caído): só o servidor percebe na criação.
    kurioMocks.nft.update('emerald-ape-042', { price: eth('1.5') });
    await act(async () => {
      await result.current.confirm();
    });
    expect(result.current.step).toBe('reviewing');
    expect(result.current.review.notice).toBe(CHECKOUT_MESSAGES.outdated);
    expect(result.current.review.changes[0]).toMatchObject({ kind: 'price', after: '1.5' });
    expect(result.current.canConfirm).toBe(false);
  });

  it('rascunho: salvo com debounce, restaurado na volta e invisível para outro usuário', async () => {
    const first = await setup();
    act(() => first.result.current.form.setValue('note', 'Entregar na carteira fria'));
    await waitFor(() =>
      expect(sessionStorage.getItem(checkoutDraftKey('u-ana'))).toContain('carteira fria'),
    );
    first.unmount();

    const again = await renderHookWithProviders(() => useCheckoutFacade(), {
      session: { token: first.auth.session.token, user: first.auth.user },
    });
    expect(again.result.current.form.getValues('note')).toBe('Entregar na carteira fria');
    again.unmount();

    const bruno = await setup('bruno');
    expect(bruno.result.current.form.getValues('note')).toBe('');
    expect(bruno.result.current.form.getValues('displayName')).not.toBe('Ana Lima');
  });
});
