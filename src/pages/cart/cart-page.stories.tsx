import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { fillCart } from '../../../.storybook/helpers/cart';
import { CartPage } from './cart-page';

const FIGMA_LIKE = [
  { nftId: 'emerald-ape-042', editionId: '1-50' as const, quantity: 2 },
  { nftId: 'neon-vessel-552', editionId: '1-50' as const, quantity: 1 },
  { nftId: 'golden-beat-207', editionId: 'open' as const, quantity: 3 },
];

/** `/carrinho` no app real contra a API simulada. */
const meta = {
  title: 'Pages/Cart',
  component: CartPage,
  parameters: { layout: 'fullscreen', appRoutes: true, route: '/carrinho' },
  globals: { viewport: { value: 'desktop1440' } },
  beforeEach: async () => {
    await fillCart(FIGMA_LIKE);
  },
} satisfies Meta<typeof CartPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('table', {}, { timeout: 5000 })).toBeVisible();
    await expect(
      await canvas.findByRole('link', { name: 'Conectar e finalizar' }, { timeout: 5000 }),
    ).toBeVisible();
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole(
      'list',
      { name: 'Itens do carrinho' },
      { timeout: 5000 },
    );
  },
};

export const Empty: Story = {
  beforeEach: async () => {
    await fillCart([]);
  },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('Seu carrinho está vazio', {}, { timeout: 5000 }),
    ).toBeVisible();
  },
};

export const Loading: Story = {
  parameters: { mockScenario: 'slow' },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('Carregando carrinho…', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  },
};
