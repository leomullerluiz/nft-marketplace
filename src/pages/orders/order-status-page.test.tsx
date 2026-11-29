import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AuthResponse, CreateOrderInput } from '@/contracts';
import { eth } from '@/lib/eth';
import { kurioMocks } from '@/mocks/control/api';
import { resolveOrder } from '@/mocks/db/repositories/orders';
import { activateScenario } from '@/mocks/scenarios/runtime';
import { api } from '@/services/api';
import { renderApp } from '@/test/app';
import { loginAs, setToken } from '@/test/mock-auth';

/** Pedido pendente de ana, criado pela API simulada. */
async function pendingOrder() {
  const auth = await loginAs('ana');
  await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 2 });
  await api.wallets.connect('w-ana-primary', { network: 'ethereum' });
  const quote = await api.quotes.create({ network: 'ethereum' });
  const input: CreateOrderInput = {
    quoteId: quote.id,
    quoteHash: quote.hash,
    walletId: 'w-ana-primary',
    network: 'ethereum',
    collector: { displayName: 'Ana Lima', username: 'ana', email: 'ana@kurio.dev' },
  };
  const { order } = await api.orders.create(input, crypto.randomUUID());
  return { auth, order };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('OrderStatusPage', () => {
  it('pendente → consulta de segurança mostra o recibo confirmado; mudança no catálogo não altera', async () => {
    const { auth, order } = await pendingOrder();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await renderApp(`/pedidos/${order.id}`, { initialAuth: auth });
    expect(
      await screen.findByRole('article', { name: 'Aguardando confirmação na rede Ethereum' }),
    ).toBeInTheDocument();

    resolveOrder(order.id, 'confirmed');
    // Sem tempo real nos testes: a consulta a cada 5s encontra o pedido confirmado.
    await act(() => vi.advanceTimersByTimeAsync(5000));
    const receipt = await screen.findByRole('article', {
      name: 'Seus NFTs agora estão na sua carteira',
    });
    expect(within(receipt).getAllByText(order.total + ' ETH').length).toBeGreaterThan(0);

    kurioMocks.nft.update('emerald-ape-042', { price: eth('9.99') });
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(within(receipt).getByText('2.38 ETH')).toBeInTheDocument();
    expect(within(receipt).queryByText(/9\.99/)).toBeNull();
  });

  it('recusado: motivo e "Tentar novamente" volta ao pagamento', async () => {
    const { auth, order } = await pendingOrder();
    resolveOrder(order.id, 'rejected', 'Saldo insuficiente na carteira');
    const { user, router } = await renderApp(`/pedidos/${order.id}`, { initialAuth: auth });
    const receipt = await screen.findByRole('article', { name: 'Pagamento recusado' });
    expect(within(receipt).getByText('Saldo insuficiente na carteira')).toBeInTheDocument();
    await user.click(within(receipt).getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/checkout/pagamento'));
  });

  it('pedido de outra conta: "Este pedido não pertence à sua conta"', async () => {
    const { order } = await pendingOrder();
    const bruno: AuthResponse = await loginAs('bruno');
    setToken(bruno.session.token);
    await renderApp(`/pedidos/${order.id}`, { initialAuth: bruno });
    expect(
      await screen.findByRole('heading', { name: 'Este pedido não pertence à sua conta' }),
    ).toBeInTheDocument();
  });

  it('pedido inexistente: "Pedido não encontrado"', async () => {
    const auth = await loginAs('ana');
    await renderApp('/pedidos/order-9999', { initialAuth: auth });
    expect(
      await screen.findByRole('heading', { name: 'Pedido não encontrado' }),
    ).toBeInTheDocument();
  });

  it('cenário forbidden: 403 até no próprio pedido', async () => {
    const { auth, order } = await pendingOrder();
    activateScenario('forbidden');
    await renderApp(`/pedidos/${order.id}`, { initialAuth: auth });
    expect(
      await screen.findByRole('heading', { name: 'Este pedido não pertence à sua conta' }),
    ).toBeInTheDocument();
  });
});
