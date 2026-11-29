import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, waitFor, within } from 'storybook/test';
import { seedOrder } from '../../../.storybook/helpers/orders';
import { OrderStatusPage } from './order-status-page';

/** `/pedidos/$orderId` no app real, com login e pedido no banco simulado. */
const meta = {
  title: 'Pages/OrderStatus',
  component: OrderStatusPage,
  args: { orderId: 'order-story' },
  parameters: {
    layout: 'fullscreen',
    appRoutes: true,
    route: '/pedidos/order-story-pending',
    loginAs: 'ana',
  },
  globals: { viewport: { value: 'desktop1440' } },
  beforeEach: () => {
    seedOrder('order-story-pending', 'u-ana', 'pending');
    seedOrder('order-story-confirmed', 'u-ana', 'confirmed');
    seedOrder('order-story-rejected', 'u-ana', 'rejected');
    seedOrder('order-story-bruno', 'u-bruno', 'confirmed');
  },
} satisfies Meta<typeof OrderStatusPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Pending: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole(
        'article',
        { name: 'Aguardando confirmação na rede Ethereum' },
        { timeout: 5000 },
      ),
    ).toBeVisible();
  },
};

/** Desktop: recibo em diálogo sobre a página (como no Figma). */
export const Confirmed: Story = {
  parameters: { route: '/pedidos/order-story-confirmed' },
  play: async () => {
    const dialog = await screen.findByRole(
      'dialog',
      { name: 'Pedido KUR-000123 confirmado' },
      { timeout: 5000 },
    );
    await waitFor(() =>
      expect(
        within(dialog).getByRole('heading', { name: 'Seus NFTs agora estão na sua carteira' }),
      ).toBeVisible(),
    );
  },
};

/** Mobile: o recibo é a página, em 1 coluna. */
export const ConfirmedMobile: Story = {
  parameters: { route: '/pedidos/order-story-confirmed' },
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole(
      'article',
      { name: 'Seus NFTs agora estão na sua carteira' },
      { timeout: 5000 },
    );
  },
};

export const Rejected: Story = {
  parameters: { route: '/pedidos/order-story-rejected' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('article', { name: 'Pagamento recusado' }, { timeout: 5000 });
    await expect(canvas.getByText('Saldo insuficiente na carteira')).toBeVisible();
  },
};

/** Pedido de bruno aberto por ana. */
export const Forbidden: Story = {
  parameters: { route: '/pedidos/order-story-bruno' },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole(
        'heading',
        { name: 'Este pedido não pertence à sua conta' },
        { timeout: 5000 },
      ),
    ).toBeVisible();
  },
};
