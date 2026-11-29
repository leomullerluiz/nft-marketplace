import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { createAppRouter } from '@/app/router';
import { SessionProvider } from '@/app/session-provider';
import { createSessionRuntime } from '@/app/session-runtime';
import { resetMockState } from '@/mocks/node';
import { createTestQueryClient } from '@/test/query-client';

async function renderHome(path = '/', scenario?: string) {
  if (scenario) resetMockState(scenario);
  const queryClient = createTestQueryClient();
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const runtime = createSessionRuntime({ queryClient, router });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider runtime={runtime}>
        <RouterProvider router={router} />
      </SessionProvider>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1, name: 'Seja dono do futuro da arte digital' });
  return { ...utils, router, user: userEvent.setup() };
}

const results = () => screen.findByRole('list', { name: 'Resultados do catálogo' });

describe('HomePage', () => {
  it('hero, catálogo com resumo, promoções e blog', async () => {
    await renderHome();
    expect(within(await results()).getAllByRole('listitem')).toHaveLength(10);
    expect(screen.getByText('Mostrando 1–10 de 60')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Artes em destaque' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explorar: Lançamentos gênesis/ })).toHaveAttribute(
      'href',
      '/?aba=novos#catalogo',
    );
    expect(
      screen.getByRole('heading', { level: 2, name: 'Diário da Cunhagem' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Em breve')).toHaveLength(4);
  });

  it('filtros pelo painel vão para a URL, viram chips e são removíveis', async () => {
    const { router, user } = await renderHome('/?pagina=2');
    await results();
    await user.click(screen.getByRole('button', { name: 'Filtros' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtros' });
    await user.click(await within(sheet).findByRole('checkbox', { name: /^Música/ }));
    await waitFor(() => expect(router.state.location.href).toBe('/?colecoes=musica'));
    await user.click(within(sheet).getByRole('button', { name: /^Ver \d+ resultados$/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    const chips = screen.getByRole('list', { name: 'Filtros ativos' });
    expect(within(chips).getByText('Música')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtros (1)' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Remover filtro Música' }));
    await waitFor(() => expect(router.state.location.href).toBe('/'));
  });

  it('trocar a ordem volta para a página 1', async () => {
    const { router, user } = await renderHome();
    await results();
    await user.click(screen.getByRole('button', { name: 'Página 2' }));
    await waitFor(() => expect(router.state.location.href).toBe('/?pagina=2'));
    await waitFor(() => expect(screen.getByText('Mostrando 11–20 de 60')).toBeInTheDocument());
    await user.click(screen.getByRole('tab', { name: 'Em alta' }));
    await waitFor(() => expect(router.state.location.href).toBe('/?aba=em-alta'));
  });

  it('busca vem da URL e mostra o chip', async () => {
    await renderHome('/?busca=nomad');
    const list = await results();
    expect(
      within(list)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(expect.arrayContaining(['Sage Nomad #009', 'Violet Nomad #314']));
    expect(screen.getByRole('searchbox', { name: 'Buscar NFTs e coleções' })).toHaveValue('nomad');
    expect(screen.getByText('Busca: “nomad”')).toBeInTheDocument();
  });

  it('cenário empty: estado vazio com "Limpar filtros"', async () => {
    await renderHome('/', 'empty');
    expect(await screen.findByText('Nenhum NFT encontrado para esses filtros')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Limpar filtros' })).toBeInTheDocument();
  });

  it('cenário server-error: erro com "Tentar novamente"; filtros continuam', async () => {
    await renderHome('/', 'server-error');
    const alert = await screen.findByRole('alert', {}, { timeout: 4000 });
    expect(alert).toHaveTextContent('Não foi possível carregar os NFTs');
    expect(within(alert).getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtros' })).toBeEnabled();
  });

  it('sem violações de acessibilidade', async () => {
    const { container } = await renderHome();
    await results();
    expect(await axe(container)).toHaveNoViolations();
  });
});
