import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { MobileBottomNav } from './mobile-bottom-nav';

const meta = {
  title: 'Layout/MobileBottomNav',
  component: MobileBottomNav,
  parameters: { layout: 'fullscreen', route: '/' },
  globals: { viewport: { value: 'mobile390' } },
  args: { active: 'inicio', cartCount: 0 },
  // Altura para a barra fixa aparecer no Docs.
  decorators: [(Story) => <div className="min-h-40">{Story()}</div>],
} satisfies Meta<typeof MobileBottomNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Inicio: Story = {
  play: async ({ canvasElement }) => {
    const nav = within(canvasElement).getByRole('navigation', { name: 'Navegação inferior' });
    await expect(within(nav).getByRole('link', { name: 'Início' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  },
};

export const Favoritos: Story = {
  args: { active: 'favoritos' },
  parameters: { route: '/favoritos' },
};

export const CarrinhoComItens: Story = {
  args: { active: 'carrinho', cartCount: 3 },
  parameters: { route: '/carrinho' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('link', { name: 'Carrinho, 3 itens' }),
    ).toHaveAttribute('aria-current', 'page');
  },
};

export const Perfil: Story = { args: { active: 'perfil' }, parameters: { route: '/perfil' } };

/** Telas fora da barra (ex.: detalhe): nenhum item ativo. */
export const NenhumAtivo: Story = {
  args: { active: null },
  parameters: { route: '/nft/emerald-ape-042' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('link', { current: 'page' })).toBeNull();
  },
};
