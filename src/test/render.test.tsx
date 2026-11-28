import { useQueryClient } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import { screen } from '@testing-library/react';
import { http as mswHttp, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { http } from '@/services/http';
import { apiUrl, server } from './msw-server';
import { renderHookWithProviders, renderWithProviders } from './render';

function WhereAmI() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return <p>Rota: {pathname}</p>;
}

describe('helpers de teste', () => {
  it('renderWithProviders monta router em memória na rota pedida', async () => {
    await renderWithProviders(<WhereAmI />, { route: '/nft/emerald-ape-042' });
    expect(screen.getByText('Rota: /nft/emerald-ape-042')).toBeInTheDocument();
  });

  it('expõe o QueryClient de teste (sem retry)', async () => {
    const { queryClient } = await renderWithProviders(<WhereAmI />);
    expect(queryClient.getDefaultOptions().queries?.retry).toBe(false);
  });

  it('session injeta o token nas requisições', async () => {
    server.use(
      mswHttp.get(apiUrl('/__echo'), ({ request }) =>
        HttpResponse.json({ auth: request.headers.get('authorization') }),
      ),
    );
    await renderWithProviders(<WhereAmI />, { session: { token: 'tok_teste_00000001' } });
    const { data } = await http.get<{ auth: string }>('/__echo');
    expect(data.auth).toBe('Bearer tok_teste_00000001');
  });

  it('renderHookWithProviders dá acesso a Query e router', async () => {
    const { result, router } = await renderHookWithProviders(() => useQueryClient(), {
      route: '/carrinho',
    });
    expect(result.current).toBeDefined();
    expect(router.state.location.pathname).toBe('/carrinho');
  });
});
