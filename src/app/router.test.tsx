import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import * as announceModule from '@/lib/announce';
import { createTestQueryClient } from '@/test/query-client';
import { loginAs } from '@/test/mock-auth';
import { server } from '@/test/msw-server';
import type { AuthResponse } from '@/contracts';
import { createAppRouter } from './router';
import { SessionProvider } from './session-provider';
import { createSessionRuntime } from './session-runtime';

async function renderAt(path: string, initialAuth?: AuthResponse) {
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
  return { router, runtime, user: userEvent.setup() };
}

const authenticatedSession = () => loginAs('ana');

/** Search já validado pela rota atual (a URL guarda o texto cru). */
function currentSearch(router: ReturnType<typeof createAppRouter>) {
  return router.state.matches.at(-1)?.search;
}

const heading = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name });

describe('rotas públicas', () => {
  it('abre a Início com layout completo e título padrão', async () => {
    await renderAt('/');
    expect(await heading('Seja dono do futuro da arte digital')).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navegação inferior' })).toBeInTheDocument();
    expect(document.title).toBe('Kurio — Marketplace de NFTs');
  });

  it('abre o detalhe por acesso direto, com título do NFT e Mercado ativo', async () => {
    await renderAt('/nft/emerald-ape-042');
    expect(await heading('Emerald Ape #042')).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('Emerald Ape #042 — Kurio'));
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    expect(within(nav).getByRole('link', { name: 'Mercado' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    // Tela com CTA fixo próprio: sem barra inferior.
    expect(
      screen.queryByRole('navigation', { name: 'Navegação inferior' }),
    ).not.toBeInTheDocument();
  });

  it('mostra o 404 específico para NFT inexistente', async () => {
    await renderAt('/nft/nao-existe');
    expect(await heading('NFT não encontrado')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar ao catálogo' })).toHaveAttribute(
      'href',
      '/#catalogo',
    );
  });

  it('mostra o 404 global em rota desconhecida', async () => {
    await renderAt('/rota-que-nao-existe');
    expect(await heading('Página não encontrada')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar ao início' })).toHaveAttribute('href', '/');
  });
});

describe('erro inesperado', () => {
  it('mostra a tela de erro e "Tentar novamente" recarrega a rota', async () => {
    let fail = true;
    server.use(
      http.get('*/nfts/:id', () =>
        fail
          ? HttpResponse.json({ code: 'INTERNAL', message: 'Falha no servidor' }, { status: 500 })
          : undefined,
      ),
    );
    const { user } = await renderAt('/nft/emerald-ape-042');
    expect(await heading('Não foi possível carregar esta página')).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await heading('Emerald Ape #042')).toBeInTheDocument();
  });
});

describe('proteção de rotas', () => {
  it.each(['/checkout/pagamento', '/perfil', '/carteiras', '/favoritos', '/pedidos/ord_1'])(
    'sem sessão, %s redireciona para /entrar guardando o destino',
    async (path) => {
      const { router } = await renderAt(path);
      expect(await heading('Entrar')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/entrar');
      expect(router.state.location.search).toEqual({ redirect: path });
    },
  );

  it('preserva search params do destino no redirect', async () => {
    const { router } = await renderAt('/perfil?aba=colecao');
    await heading('Entrar');
    expect(router.state.location.href).toBe('/entrar?redirect=%2Fperfil%3Faba%3Dcolecao');
  });

  it('com sessão, abre a área de conta sem rodapé e com a seção ativa', async () => {
    await renderAt('/carteiras', await authenticatedSession());
    expect(await heading('Carteiras')).toBeInTheDocument();
    const account = screen.getByRole('navigation', { name: 'Minha conta' });
    expect(within(account).getByRole('link', { name: 'Carteiras' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    // Nenhum item principal ativo nas telas de conta.
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    expect(within(nav).queryByRole('link', { current: 'page' })).not.toBeInTheDocument();
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });

  it('com sessão, pedido inexistente mostra o 404 do pedido', async () => {
    await renderAt('/pedidos/ord_nao_existe', await authenticatedSession());
    expect(await heading('Pedido não encontrado')).toBeInTheDocument();
  });

  it('logado em /entrar volta para o redirect interno', async () => {
    const { router } = await renderAt('/entrar?redirect=%2Fcarrinho', await authenticatedSession());
    expect(await heading('Carrinho de NFTs')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/carrinho');
  });

  it('logado em /cadastro ignora redirect externo e vai para a Início', async () => {
    const { router } = await renderAt(
      '/cadastro?redirect=%2F%2Fevil.example',
      await authenticatedSession(),
    );
    await heading('Seja dono do futuro da arte digital');
    expect(router.state.location.pathname).toBe('/');
  });

  it('mostra o aviso de sessão expirada no login', async () => {
    await renderAt('/entrar?motivo=sessao-expirada');
    expect(await screen.findByRole('alert')).toHaveTextContent('Sua sessão expirou');
  });
});

describe('navegação', () => {
  it('move o foco para o h1 e anuncia o título após trocar de página', async () => {
    const spy = vi.spyOn(announceModule, 'announce');
    const { user } = await renderAt('/');
    await heading('Seja dono do futuro da arte digital');
    const results = await screen.findByRole('list', { name: 'Resultados do catálogo' });
    const card = within(results).getAllByRole('link')[0]!;
    const name = card.textContent ?? '';
    await user.click(card);
    const title = await heading(name);
    await waitFor(() => expect(title).toHaveFocus());
    expect(title).toHaveAttribute('tabindex', '-1');
    await waitFor(() => expect(spy).toHaveBeenCalledWith(`${name} — Kurio`));
    spy.mockRestore();
  });

  it('não move o foco quando só os search params mudam', async () => {
    const { router } = await renderAt('/');
    await heading('Seja dono do futuro da arte digital');
    const search = screen.getByRole('searchbox', { name: 'Buscar NFTs' });
    search.focus();
    await router.navigate({ to: '/', search: { aba: 'novos' } });
    await waitFor(() => expect(currentSearch(router)).toMatchObject({ aba: 'novos' }));
    expect(search).toHaveFocus();
  });

  it('busca do header navega para a Início com o termo', async () => {
    const { router, user } = await renderAt('/carrinho');
    await heading('Carrinho de NFTs');
    await user.type(screen.getByRole('searchbox', { name: 'Buscar NFTs' }), 'ape{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(currentSearch(router)).toMatchObject({ busca: 'ape' });
    expect(router.state.location.hash).toBe('catalogo');
  });

  it('serializa listas como CSV e omite valores padrão na URL', async () => {
    const { router } = await renderAt('/');
    await heading('Seja dono do futuro da arte digital');
    await router.navigate({
      to: '/',
      search: { colecoes: ['arte-digital', 'musica'], aba: 'todos', pagina: 2 },
    });
    await waitFor(() =>
      expect(router.state.location.href).toBe('/?colecoes=arte-digital%2Cmusica&pagina=2'),
    );
    expect(currentSearch(router)).toMatchObject({
      colecoes: ['arte-digital', 'musica'],
      aba: 'todos',
      pagina: 2,
    });
  });

  it('lê da URL valores inválidos sem quebrar (cai nos padrões)', async () => {
    const { router } = await renderAt('/?pagina=abc&ordem=xyz&colecoes=arte-digital,musica');
    await heading('Seja dono do futuro da arte digital');
    expect(currentSearch(router)).toMatchObject({
      pagina: 1,
      ordem: 'recentes',
      colecoes: ['arte-digital', 'musica'],
    });
  });
});
