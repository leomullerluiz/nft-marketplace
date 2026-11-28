import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/render';
import { SiteHeader, type SiteHeaderProps } from './site-header';

function renderHeader(props: Partial<SiteHeaderProps> = {}, route = '/') {
  const onSearch = vi.fn();
  const result = renderWithProviders(
    <SiteHeader
      activeNav="inicio"
      cartCount={0}
      user={null}
      currentHref="/nft/emerald-ape-042?edicao=1-50"
      onSearch={onSearch}
      {...props}
    />,
    { route },
  );
  return result.then((utils) => ({ ...utils, onSearch }));
}

const mainNav = () => screen.getByRole('navigation', { name: 'Principal' });

describe('SiteHeader', () => {
  it.each([
    ['inicio', 'Início', '/'],
    ['mercado', 'Mercado', '/nft/emerald-ape-042'],
    ['mercado', 'Mercado', '/#catalogo'],
  ] as const)('marca %s como item ativo (%s em %s)', async (activeNav, label, route) => {
    await renderHeader({ activeNav }, route);
    expect(within(mainNav()).getByRole('link', { name: label })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(mainNav()).getAllByRole('link', { current: 'page' })).toHaveLength(1);
  });

  it('não marca nenhum item nas telas de conta', async () => {
    await renderHeader({ activeNav: null }, '/perfil');
    expect(within(mainNav()).queryByRole('link', { current: 'page' })).not.toBeInTheDocument();
  });

  it('itens fora do escopo ficam indisponíveis e alcançáveis por teclado', async () => {
    await renderHeader();
    for (const label of ['Criadores', 'Aprenda']) {
      const item = within(mainNav()).getByRole('link', { name: label });
      expect(item).toHaveAttribute('aria-disabled', 'true');
      expect(item).toHaveAttribute('tabindex', '0');
      expect(item).toHaveAccessibleDescription('Indisponível nesta demonstração');
    }
  });

  it.each([
    [0, 'Carrinho, vazio'],
    [1, 'Carrinho, 1 item'],
    [3, 'Carrinho, 3 itens'],
  ])('contador do carrinho com nome acessível (%i)', async (count, name) => {
    await renderHeader({ cartCount: count });
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', '/carrinho');
  });

  it('mostra 99+ acima de 99 itens', async () => {
    await renderHeader({ cartCount: 120 });
    expect(screen.getByText('99+')).toBeInTheDocument();
  });

  it('visitante: Entrar abre o diálogo sobre a tela atual e guarda o destino', async () => {
    await renderHeader({}, '/nft/emerald-ape-042?edicao=1-50');
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute(
      'href',
      '/nft/emerald-ape-042?edicao=1-50&auth=entrar&redirect=%2Fnft%2Femerald-ape-042%3Fedicao%3D1-50',
    );
  });

  it('logado: menu da conta com atalhos e Sair', async () => {
    const onSignOut = vi.fn();
    const { user } = await renderHeader({
      user: { displayName: 'Ana Souza', avatarUrl: null },
      onSignOut,
    });
    expect(screen.queryByRole('link', { name: 'Entrar' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Menu da conta de Ana Souza' }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Meu perfil' })).toHaveAttribute(
      'href',
      '/perfil',
    );
    expect(within(menu).getByRole('menuitem', { name: 'Carteiras' })).toHaveAttribute(
      'href',
      '/carteiras',
    );
    expect(within(menu).getByRole('menuitem', { name: 'Lista de interesse' })).toHaveAttribute(
      'href',
      '/favoritos',
    );
    await user.click(within(menu).getByRole('menuitem', { name: 'Sair' }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it('mostra as iniciais quando não há avatar', async () => {
    await renderHeader({ user: { displayName: 'ana souza lima', avatarUrl: null } });
    expect(screen.getByText('AS')).toBeInTheDocument();
  });

  it('envia a busca sem espaços nas pontas', async () => {
    const { user, onSearch } = await renderHeader({ defaultSearch: 'ape' });
    const input = screen.getByRole('searchbox', { name: 'Buscar NFTs' });
    expect(input).toHaveValue('ape');
    await user.clear(input);
    await user.type(input, '  emerald  ');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(onSearch).toHaveBeenCalledWith('emerald');
  });

  it('não tem violações de acessibilidade', async () => {
    const { container } = await renderHeader({ cartCount: 2 });
    expect(await axe(container)).toHaveNoViolations();
  });
});
