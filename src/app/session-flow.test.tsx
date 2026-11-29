/**
 * Sessão de ponta a ponta no router real: login pela tela e pelo diálogo do
 * header, logout, expiração em rota privada e recuperação após refresh.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { AuthResponse } from '@/contracts';
import { SESSION_STORAGE_KEY } from '@/facades/session';
import { expireSessions } from '@/mocks/db/repositories/sessions';
import { api } from '@/services/api';
import { FIXTURE_PASSWORD, loginAs } from '@/test/mock-auth';
import { createTestQueryClient } from '@/test/query-client';
import { createAppRouter } from './router';
import { SessionProvider } from './session-provider';
import { createSessionRuntime } from './session-runtime';

async function renderApp(path: string, initialAuth?: AuthResponse) {
  const queryClient = createTestQueryClient();
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createAppRouter(queryClient, { history });
  const runtime = createSessionRuntime({ queryClient, router, initialAuth });
  render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider runtime={runtime}>
        <RouterProvider router={router} />
      </SessionProvider>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(router.state.status).toBe('idle'));
  return { router, runtime, queryClient, user: userEvent.setup() };
}

const heading = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name });

async function fillLogin(
  user: ReturnType<typeof userEvent.setup>,
  email: string,
  password = FIXTURE_PASSWORD,
) {
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByRole('textbox', { name: 'E-mail' }), email);
  await user.type(within(dialog).getByLabelText(/^Senha\*?$/, { selector: 'input' }), password);
  await user.click(within(dialog).getByRole('button', { name: 'Entrar' }));
  return dialog;
}

describe('login', () => {
  it('a partir do guard do checkout volta para o checkout, logado', async () => {
    // Item de visitante: entra no carrinho de ana no login (o pagamento exige itens).
    await api.cart.addItem({ nftId: 'emerald-ape-042', editionId: '1-50', quantity: 1 });
    const { router, user } = await renderApp('/checkout/pagamento');
    await heading('Entrar');
    expect(router.state.location.pathname).toBe('/entrar');

    await fillLogin(user, 'ana@kurio.dev');

    expect(await heading('Pagamento')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/checkout/pagamento');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Menu da conta de Ana/ })).toBeInTheDocument();
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toContain('u-ana');
  });

  it('credencial inválida mostra o alerta e não sai da tela', async () => {
    const { router, user } = await renderApp('/entrar');
    const dialog = await fillLogin(user, 'ana@kurio.dev', 'errada');
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('E-mail ou senha incorretos');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(router.state.location.pathname).toBe('/entrar');
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('"Entrar" do header abre o diálogo sobre a tela atual e volta para ela', async () => {
    const { router, user } = await renderApp('/carrinho');
    await heading('Carrinho de NFTs');
    await user.click(screen.getByRole('link', { name: 'Entrar' }));

    const dialog = await screen.findByRole('dialog');
    expect(router.state.location.pathname).toBe('/carrinho');
    expect(router.state.location.search).toMatchObject({ auth: 'entrar', redirect: '/carrinho' });

    await fillLogin(user, 'bruno@kurio.dev');
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(router.state.location.href).toBe('/carrinho');
    expect(screen.getByRole('button', { name: /Menu da conta de Bruno/ })).toBeInTheDocument();
  });

  it('trocar para "Criar conta" mantém o destino', async () => {
    const { router, user } = await renderApp('/entrar?redirect=%2Fperfil');
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('tab', { name: 'Criar conta' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/cadastro'));
    expect(router.state.location.search).toEqual({ redirect: '/perfil' });
    // O mesmo diálogo continua aberto (não remonta).
    expect(screen.getByRole('dialog')).toBe(dialog);
  });

  it('fechar o login de acesso direto vai para a Início', async () => {
    const { router, user } = await renderApp('/entrar');
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('fechar o diálogo do header tira só os parâmetros dele', async () => {
    const { router, user } = await renderApp('/carrinho?auth=entrar&redirect=%2Fcarrinho');
    await screen.findByRole('dialog');
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(router.state.location.href).toBe('/carrinho'));
  });
});

describe('cadastro', () => {
  it('cria a conta e já entra', async () => {
    const { router, user } = await renderApp('/cadastro');
    const dialog = await screen.findByRole('dialog');
    const input = (name: string) =>
      within(dialog).getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });
    await user.type(input('Nome de usuário'), 'nova_conta');
    await user.type(input('E-mail'), 'nova@kurio.dev');
    await user.type(input('Senha'), 'Senha@123');
    await user.type(input('Confirmar senha'), 'Senha@123');
    await user.click(within(dialog).getByRole('button', { name: 'Criar conta' }));

    await heading('Seja dono do futuro da arte digital');
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('button', { name: /Menu da conta de nova_conta/ })).toBeInTheDocument();
  });
});

describe('logout', () => {
  it('em rota privada volta para a Início e as rotas privadas pedem login', async () => {
    const { router, user, queryClient } = await renderApp('/perfil', await loginAs('ana'));
    await heading('Perfil do colecionador');
    queryClient.setQueryData(['private', 'u-ana', 'favorites'], ['emerald-ape-042']);

    await user.click(screen.getByRole('button', { name: /Menu da conta de Ana/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sair' }));

    await heading('Seja dono do futuro da arte digital');
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('link', { name: 'Entrar' })).toBeInTheDocument();
    expect(queryClient.getQueryData(['private', 'u-ana', 'favorites'])).toBeUndefined();
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();

    await router.navigate({ to: '/favoritos' });
    await heading('Entrar');
    expect(router.state.location.pathname).toBe('/entrar');
  });
});

describe('expiração', () => {
  it('em rota privada leva ao login com o aviso e volta após entrar', async () => {
    const { router, runtime, user } = await renderApp('/carteiras', await loginAs('ana'));
    await heading('Carteiras');

    expireSessions('u-ana');
    await api.wallets.list().catch(() => undefined);

    await heading('Entrar');
    expect(router.state.location.pathname).toBe('/entrar');
    expect(router.state.location.search).toEqual({
      redirect: '/carteiras',
      motivo: 'sessao-expirada',
    });
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Sua sessão expirou');
    expect(runtime.store.getState().status).toBe('expired');

    await fillLogin(user, 'ana@kurio.dev');
    expect(await heading('Carteiras')).toBeInTheDocument();
  });

  it('em rota pública mantém a página e mostra o header deslogado', async () => {
    const { router, runtime } = await renderApp('/nft/emerald-ape-042', await loginAs('ana'));
    await heading('Emerald Ape #042');
    await runtime.controller.handleExpired();
    await waitFor(() => expect(screen.getByRole('link', { name: 'Entrar' })).toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/nft/emerald-ape-042');
  });
});

describe('refresh', () => {
  it('a sessão salva é recuperada antes das rotas privadas carregarem', async () => {
    const auth = await api.auth.login({ email: 'ana@kurio.dev', password: FIXTURE_PASSWORD });
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        token: auth.session.token,
        expiresAt: auth.session.expiresAt,
        userId: 'u-ana',
      }),
    );
    const { router } = await renderApp('/favoritos');
    expect(await heading('Lista de interesse')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/favoritos');
  });

  it('sessão salva revogada: segue deslogado e a rota privada pede login', async () => {
    const auth = await api.auth.login({ email: 'ana@kurio.dev', password: FIXTURE_PASSWORD });
    expireSessions('u-ana');
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        token: auth.session.token,
        expiresAt: auth.session.expiresAt,
        userId: 'u-ana',
      }),
    );
    const { router } = await renderApp('/favoritos');
    await heading('Entrar');
    expect(router.state.location.search).toEqual({ redirect: '/favoritos' });
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });
});
