import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test';
import { SiteHeader } from './site-header';

const meta = {
  title: 'Layout/SiteHeader',
  component: SiteHeader,
  parameters: { layout: 'fullscreen' },
  globals: { viewport: { value: 'desktop1440' } },
  args: {
    activeNav: 'inicio',
    cartCount: 0,
    user: null,
    currentHref: '/',
    onSearch: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof SiteHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LoggedOut: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const nav = canvas.getByRole('navigation', { name: 'Principal' });
    await expect(within(nav).getByRole('link', { name: 'Início' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(within(nav).getByRole('link', { name: 'Criadores' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    // Abre o diálogo de login sobre a tela atual.
    await expect(canvas.getByRole('link', { name: 'Entrar' })).toHaveAttribute(
      'href',
      '/?auth=entrar&redirect=%2F',
    );

    await userEvent.type(canvas.getByRole('searchbox', { name: 'Buscar NFTs' }), 'ape{Enter}');
    await expect(args.onSearch).toHaveBeenCalledWith('ape');
  },
};

/** Header logado (não desenhado no Figma): avatar + nome com menu da conta. */
export const LoggedIn: Story = {
  args: { user: { displayName: 'Ana Lima', avatarUrl: null } },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Menu da conta de Ana Lima' }),
    );
    const menu = await screen.findByRole('menu');
    await expect(within(menu).getByRole('menuitem', { name: 'Carteiras' })).toHaveAttribute(
      'href',
      '/carteiras',
    );
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Sair' }));
    await expect(args.onSignOut).toHaveBeenCalledOnce();
    // Menu fechado: o header deixa de ficar `aria-hidden` (modal do Radix).
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  },
};

export const CartWithItems: Story = {
  args: { cartCount: 3 },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('link', { name: 'Carrinho, 3 itens' }),
    ).toBeVisible();
  },
};

/** Detalhe e carrinho: "Mercado" ativo, como no Figma. */
export const ActiveMercado: Story = {
  args: { activeNav: 'mercado', currentHref: '/nft/emerald-ape-042' },
  parameters: { route: '/nft/emerald-ape-042' },
  play: async ({ canvasElement }) => {
    const nav = within(canvasElement).getByRole('navigation', { name: 'Principal' });
    await expect(within(nav).getByRole('link', { name: 'Mercado' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(within(nav).getAllByRole('link', { current: 'page' })).toHaveLength(1);
  },
};

/** Tablet: busca vira atalho para o catálogo. */
export const Tablet: Story = { globals: { viewport: { value: 'tablet768' } } };

/**
 * Mobile: o header some; as telas internas usam `MobileTopBar` e a navegação
 * vai para a barra inferior. A busca + filtros da Início entram na SPEC-10.
 */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('header')).not.toBeVisible();
  },
};
