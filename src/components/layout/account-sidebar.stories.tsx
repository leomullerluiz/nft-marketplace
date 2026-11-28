import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { AccountSidebar } from './account-sidebar';

const meta = {
  title: 'Layout/AccountSidebar',
  component: AccountSidebar,
  parameters: { route: '/perfil' },
  globals: { viewport: { value: 'desktop1440' } },
  args: { active: 'perfil', onSignOut: fn() },
} satisfies Meta<typeof AccountSidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Perfil: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: 'Dados do perfil' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Sair' }));
    await expect(args.onSignOut).toHaveBeenCalledOnce();
  },
};

export const Carteiras: Story = {
  args: { active: 'carteiras' },
  parameters: { route: '/carteiras' },
};

/** Mobile: lista horizontal rolável no topo da área de conta. */
export const Mobile: Story = {
  args: { active: 'favoritos' },
  parameters: { route: '/favoritos' },
  globals: { viewport: { value: 'mobile390' } },
};
