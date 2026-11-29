import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { eth } from '@/lib/eth';
import { fillUserCart } from '../../../.storybook/helpers/cart';
import { setNftPrice } from '../../../.storybook/helpers/mocks';
import { CheckoutPage } from './checkout-page';

const ITEMS = [
  { nftId: 'emerald-ape-042', editionId: '1-50' as const, quantity: 2 },
  { nftId: 'neon-vessel-552', editionId: '1-50' as const, quantity: 1 },
];

/** `/checkout/pagamento` no app real, com login e carrinho na API simulada. */
const meta = {
  title: 'Pages/Checkout',
  component: CheckoutPage,
  parameters: {
    layout: 'fullscreen',
    appRoutes: true,
    route: '/checkout/pagamento',
    loginAs: 'ana',
  },
  globals: { viewport: { value: 'desktop1440' } },
  loaders: [
    async () => {
      await fillUserCart('ana', ITEMS);
      return {};
    },
  ],
} satisfies Meta<typeof CheckoutPage>;

export default meta;
type Story = StoryObj<typeof meta>;

const connect = async (canvas: ReturnType<typeof within>) => {
  await userEvent.click(
    await canvas.findByRole('button', { name: 'Conectar carteira' }, { timeout: 5000 }),
  );
  await canvas.findByText('Principal conectada na rede Ethereum.', {}, { timeout: 5000 });
};

export const Desktop: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('form', { name: 'Perfil do colecionador' }, { timeout: 5000 });
    await waitFor(
      () => expect(canvas.getByLabelText(/^Nome de exibição/)).toHaveValue('Ana Lima'),
      {
        timeout: 5000,
      },
    );
    await canvas.findByRole('radiogroup', { name: 'Carteira e rede' }, { timeout: 5000 });
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('radiogroup', { name: 'Carteira e rede' }, { timeout: 5000 });
    await expect(canvas.getByRole('button', { name: /Dados do colecionador/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  },
};

/** Bruno: sem carteira cadastrada (o carrinho dele já tem um item). */
export const NoWallets: Story = {
  parameters: { loginAs: 'bruno' },
  loaders: [],
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(
        'Cadastre uma carteira para continuar',
        {},
        { timeout: 5000 },
      ),
    ).toBeVisible();
  },
};

/**
 * Preço muda entre o carrinho e a revisão (controle do mock): a revisão mostra
 * o antes/depois e só libera "Confirmar compra" depois de aceitar.
 */
export const PriceChangeDuringReview: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await connect(canvas);
    setNftPrice('emerald-ape-042', eth('1.31'));
    await userEvent.click(canvas.getByRole('button', { name: 'Revisar pedido' }));
    const review = within(await screen.findByRole('dialog', { name: 'Revisar pedido' }));
    await review.findByText(
      'O preço de Emerald Ape #042 (edição 1/50) subiu.',
      {},
      { timeout: 5000 },
    );
    const confirm = review.getByRole('button', { name: 'Confirmar compra' });
    await expect(confirm).toBeDisabled();
    await userEvent.click(review.getByRole('button', { name: 'Aceitar novos valores' }));
    await waitFor(() => expect(confirm).toBeEnabled());
  },
};
