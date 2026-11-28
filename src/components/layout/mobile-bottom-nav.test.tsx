import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/render';
import { MobileBottomNav } from './mobile-bottom-nav';

describe('MobileBottomNav', () => {
  it.each([
    ['inicio', 'Início', '/'],
    ['favoritos', 'Favoritos', '/favoritos'],
    ['carrinho', 'Carrinho, vazio', '/carrinho'],
    ['perfil', 'Perfil', '/perfil'],
  ] as const)('marca %s como ativo', async (active, name, route) => {
    await renderWithProviders(<MobileBottomNav active={active} cartCount={0} />, { route });
    expect(screen.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('link', { current: 'page' })).toHaveLength(1);
  });

  it('sem item ativo em telas que não estão na barra', async () => {
    await renderWithProviders(<MobileBottomNav active={null} cartCount={0} />, {
      route: '/nft/emerald-ape-042',
    });
    expect(screen.queryByRole('link', { current: 'page' })).not.toBeInTheDocument();
  });

  it('em /#catalogo, só Explorar fica ativo', async () => {
    await renderWithProviders(<MobileBottomNav active={null} cartCount={0} />, {
      route: '/#catalogo',
    });
    expect(screen.getAllByRole('link', { current: 'page' })).toEqual([
      screen.getByRole('link', { name: 'Explorar catálogo' }),
    ]);
  });

  it('destinos e alvos de toque com pelo menos 44px', async () => {
    await renderWithProviders(<MobileBottomNav active="inicio" cartCount={2} />);
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/favoritos',
      '/#catalogo',
      '/carrinho',
      '/perfil',
    ]);
    for (const link of links) {
      expect(link.className).toMatch(/\b(min-h-11|size-14)\b/);
    }
    expect(screen.getByRole('link', { name: 'Carrinho, 2 itens' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explorar catálogo' })).toBeInTheDocument();
  });

  it('não tem violações de acessibilidade', async () => {
    const { container } = await renderWithProviders(
      <MobileBottomNav active="inicio" cartCount={3} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
