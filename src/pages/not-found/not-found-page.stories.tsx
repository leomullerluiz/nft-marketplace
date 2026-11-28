import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { NotFoundPage, OrderNotFoundPage } from './not-found-page';

/** Telas de "não encontrado" dentro do app real (rota inexistente e recurso inexistente). */
const meta = {
  title: 'Pages/NotFound',
  component: NotFoundPage,
  parameters: { layout: 'fullscreen', appRoutes: true, route: '/rota-que-nao-existe' },
} satisfies Meta<typeof NotFoundPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Global: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('heading', { level: 1, name: 'Página não encontrada' }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('link', { name: 'Voltar ao início' }));
    await waitFor(() =>
      expect(
        canvas.getByRole('heading', { level: 1, name: 'Seja dono do futuro da arte digital' }),
      ).toBeVisible(),
    );
  },
};

/** `/nft/:id` inexistente: o loader lança `notFound()`. */
export const Nft: Story = {
  parameters: { route: '/nft/nao-existe' },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('heading', { level: 1, name: 'NFT não encontrado' }),
    ).toBeVisible();
  },
};

/** Componente isolado (o pedido exige sessão; ver Pages/Navegação). */
export const Pedido: Story = {
  parameters: { appRoutes: false },
  render: () => <OrderNotFoundPage />,
};
