import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, waitFor, within } from 'storybook/test';
import { SimulatedTxDialog } from './simulated-tx-dialog';

/** "Ver no Etherscan" de uma compra simulada: dados e aviso, sem link quebrado. */
const meta = {
  title: 'Marketplace/Checkout/SimulatedTxDialog',
  component: SimulatedTxDialog,
  globals: { viewport: { value: 'desktop1440' } },
  args: {
    open: true,
    onOpenChange: fn(),
    txHash: '0xa91f3b5c7d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3ee82c',
    network: 'ethereum',
  },
} satisfies Meta<typeof SimulatedTxDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async () => {
    const dialog = within(await screen.findByRole('dialog', { name: 'Transação simulada' }));
    await waitFor(() => expect(dialog.getByText(/não há registro desta transação/)).toBeVisible());
    await expect(dialog.getByText('Confirmada')).toBeVisible();
  },
};
