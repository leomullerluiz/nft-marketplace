import { QueryClient } from '@tanstack/react-query';
import { createMemoryHistory } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { AppProviders } from './providers';
import { createQueryClient } from './query-client';

function renderApp(path = '/') {
  const history = createMemoryHistory({ initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<AppProviders history={history} queryClient={queryClient} />);
}

describe('AppProviders', () => {
  it('monta o router e renderiza a rota inicial', async () => {
    renderApp('/');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Seja dono do futuro da arte digital' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'conteudo');
    expect(screen.getByRole('link', { name: 'Pular para o conteúdo' })).toHaveAttribute(
      'href',
      '#conteudo',
    );
  });

  it('cria o próprio QueryClient e usa o histórico do navegador por padrão', async () => {
    window.history.replaceState(null, '', '/');
    render(<AppProviders />);
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('não tem violações de acessibilidade na rota inicial', async () => {
    const { container } = renderApp('/');
    await screen.findByRole('heading', { level: 1 });
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('createQueryClient', () => {
  it('não retenta mutations e mantém dados frescos por 30s', () => {
    const client = createQueryClient();
    const defaults = client.getDefaultOptions();
    expect(defaults.mutations?.retry).toBe(false);
    expect(defaults.queries?.staleTime).toBe(30_000);
  });
});
