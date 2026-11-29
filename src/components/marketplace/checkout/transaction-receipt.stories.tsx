import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { storyOrder } from '../../../../.storybook/helpers/orders';
import { TransactionReceipt } from './transaction-receipt';

/** Recibo a partir do snapshot do pedido (o catálogo nunca é lido). */
const meta = {
  title: 'Marketplace/Checkout/TransactionReceipt',
  component: TransactionReceipt,
  globals: { viewport: { value: 'desktop1440' } },
  decorators: [(Story) => <div className="max-w-[28rem]">{Story()}</div>],
  args: {
    order: storyOrder(),
    onViewTransaction: fn(),
    onRetry: fn(),
    onBackToCart: fn(),
  },
} satisfies Meta<typeof TransactionReceipt>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Como no Figma: THANK YOU, faixa, detalhes, taxa, total e barra laranja. */
export const Confirmed: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('article', { name: 'Seus NFTs agora estão na sua carteira' }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Ver no Etherscan' }));
    await expect(args.onViewTransaction).toHaveBeenCalled();
  },
};

export const Pending: Story = {
  args: { order: storyOrder({ status: 'pending', version: 1, txHash: null }) },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('article', {
        name: 'Aguardando confirmação na rede Ethereum',
      }),
    ).toHaveAttribute('aria-busy', 'true');
  },
};

export const Rejected: Story = {
  args: {
    order: storyOrder({
      status: 'rejected',
      txHash: null,
      failureReason: 'Saldo insuficiente na carteira',
    }),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Tentar novamente' }));
    await expect(args.onRetry).toHaveBeenCalled();
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  decorators: [(Story) => <div className="p-4">{Story()}</div>],
};
