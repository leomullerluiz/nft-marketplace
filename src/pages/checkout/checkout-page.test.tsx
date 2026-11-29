import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { attemptKey } from '@/facades/orders';
import { activateScenario } from '@/mocks/scenarios/runtime';
import { api } from '@/services/api';
import { renderApp } from '@/test/app';
import { loginAs } from '@/test/mock-auth';

async function withItem(user: 'ana' | 'bruno' = 'ana') {
  const auth = await loginAs(user);
  await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
  return auth;
}

describe('CheckoutPage', () => {
  it('carrinho vazio: volta ao carrinho', async () => {
    const { router } = await renderApp('/checkout/pagamento', {
      initialAuth: await loginAs('ana'),
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/carrinho'));
  });

  it('tentativa com pedido já criado: volta para o pedido (nunca outra compra)', async () => {
    const auth = await withItem();
    localStorage.setItem(
      attemptKey(auth.user.id),
      JSON.stringify({
        idempotencyKey: '9b2f4c1e-7a3d-4e8b-9c0f-1a2b3c4d5e6f',
        payloadHash: 'abc12345',
        payload: {
          quoteId: 'quote-1',
          quoteHash: 'qh_12345678',
          walletId: 'w-ana-primary',
          network: 'ethereum',
          collector: { displayName: 'Ana Lima', username: 'ana', email: 'ana@kurio.dev' },
        },
        orderId: 'order-0042',
        createdAt: new Date().toISOString(),
      }),
    );
    const { router } = await renderApp('/checkout/pagamento', { initialAuth: auth });
    await waitFor(() => expect(router.state.location.pathname).toBe('/pedidos/order-0042'));
  });

  it('sem carteira cadastrada: leva ao cadastro com volta ao pagamento', async () => {
    const auth = await withItem('bruno');
    await renderApp('/checkout/pagamento', { initialAuth: auth });
    expect(await screen.findByText('Cadastre uma carteira para continuar')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cadastrar carteira' })).toHaveAttribute(
      'href',
      '/carteiras?redirect=%2Fcheckout%2Fpagamento',
    );
  });

  it('conecta, revisa e confirma: vai para o pedido', async () => {
    const auth = await withItem();
    const { user, router } = await renderApp('/checkout/pagamento', { initialAuth: auth });
    const wallets = await screen.findByRole('radiogroup', { name: 'Carteira e rede' });
    expect(within(wallets).getByRole('radio', { name: /Principal/ })).toBeChecked();

    // Sem conexão: não abre e explica junto da carteira.
    await user.click(await screen.findByRole('button', { name: 'Revisar pedido' }));
    expect(
      await screen.findByText('Conecte a carteira para revisar o pedido.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Conectar carteira' }));
    expect(await screen.findByText('Principal conectada na rede Ethereum.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));

    const review = await screen.findByRole('dialog', { name: 'Revisar pedido' });
    const confirm = await within(review).findByRole('button', { name: 'Confirmar compra' });
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(confirm);
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/pedidos\/order-/));
  });

  it('formulário com erro no mobile: abre "Dados do colecionador" e foca o campo', async () => {
    const auth = await withItem();
    const { user } = await renderApp('/checkout/pagamento', { initialAuth: auth });
    const toggle = await screen.findByRole('button', { name: /Dados do colecionador/ });
    await user.click(toggle);
    const name = await screen.findByLabelText(/^Nome de exibição/);
    await waitFor(() => expect(name).toHaveValue('Ana Lima'));
    await user.clear(name);
    await user.click(toggle);
    expect(screen.queryByLabelText(/^Nome de exibição/)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Revisar pedido' }));
    await waitFor(() => expect(screen.getByLabelText(/^Nome de exibição/)).toHaveFocus());
    expect(screen.getByLabelText(/^Nome de exibição/)).toHaveAccessibleDescription(
      /ao menos 2 caracteres/,
    );
    // Resumo de erros no topo do formulário, com atalho para o campo.
    const summary = screen.getByText(/Corrija 1 campo/).closest('[role="alert"]') as HTMLElement;
    await user.click(screen.getByLabelText(/^E-mail/));
    await user.click(within(summary).getByRole('button', { name: /^Nome de exibição:/ }));
    expect(screen.getByLabelText(/^Nome de exibição/)).toHaveFocus();
  });

  it('wallet-refused: conexão recusada e nova tentativa', async () => {
    const auth = await withItem();
    activateScenario('wallet-refused');
    const { user } = await renderApp('/checkout/pagamento', { initialAuth: auth });
    await user.click(await screen.findByRole('button', { name: 'Conectar carteira' }));
    expect(await screen.findByText('Conexão recusada pela carteira.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });
});
