import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { WalletsPage } from './wallets-page';

/** `/carteiras` no app real, com login de verdade na API simulada. */
const meta = {
  title: 'Pages/Wallets',
  component: WalletsPage,
  parameters: { layout: 'fullscreen', appRoutes: true, route: '/carteiras', loginAs: 'ana' },
  globals: { viewport: { value: 'desktop1440' } },
} satisfies Meta<typeof WalletsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const ready = (canvas: ReturnType<typeof within>) =>
  canvas.findByRole('heading', { level: 2, name: 'Carteira secundária' }, { timeout: 5000 });

export const Desktop: Story = {
  play: async ({ canvasElement }) => {
    await ready(within(canvasElement));
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    await ready(within(canvasElement));
  },
};

/** Bruno: sem carteiras (destaque explicando que a principal é necessária). */
export const NoWallets: Story = {
  parameters: { loginAs: 'bruno' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await ready(canvas);
    await expect(canvas.getByText(/necessária para comprar/)).toBeVisible();
  },
};

/** Ana: secundária salva no card com menu ⋮. */
export const WithSecondary: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('article', { name: /Reserva, Coinbase Wallet/ }, { timeout: 5000 }),
    ).toBeVisible();
  },
};
