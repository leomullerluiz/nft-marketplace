import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { storyWallets } from '@/stories/fixtures/nfts';
import { WalletConnection, type WalletConnectionState } from './wallet-connection';
import { WalletSelector } from './wallet-selector';

const STATUS: Record<WalletConnectionState, string> = {
  disconnected: 'Selecionada',
  connecting: 'Conectando…',
  connected: 'Conectada',
  rejected: 'Conexão recusada',
};

/** "Carteira e rede" no pagamento: escolha da carteira + conexão simulada. */
const meta = {
  title: 'Marketplace/Checkout/WalletConnection',
  component: WalletConnection,
  globals: { viewport: { value: 'desktop1440' } },
  args: {
    status: 'disconnected',
    walletLabel: 'Principal',
    networkLabel: 'Ethereum',
    onConnect: fn(),
    onDisconnect: fn(),
  },
  render: (args) => (
    <div className="grid max-w-md gap-3">
      <WalletSelector
        wallets={storyWallets}
        value="w-primary"
        onChange={fn()}
        label="Carteira e rede"
        status={STATUS[args.status]}
      />
      <WalletConnection {...args} />
    </div>
  ),
} satisfies Meta<typeof WalletConnection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Disconnected: Story = {
  args: { error: 'Conecte a carteira para revisar o pedido.' },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Conectar carteira' }));
    await expect(args.onConnect).toHaveBeenCalled();
  },
};

export const Connecting: Story = {
  args: { status: 'connecting' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('button', { name: /Conectar carteira/ }),
    ).toBeDisabled();
  },
};

export const Connected: Story = {
  args: { status: 'connected' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Principal conectada na rede Ethereum.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Desconectar' }));
    await expect(args.onDisconnect).toHaveBeenCalled();
  },
};

/** Cenário `wallet-refused`: recusa com nova tentativa. */
export const Rejected: Story = {
  args: { status: 'rejected' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Conexão recusada pela carteira.')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Tentar novamente' })).toBeEnabled();
  },
};
