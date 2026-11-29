import type { Meta, StoryObj } from '@storybook/react-vite';
import { MoreVertical } from 'lucide-react';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '@/components/ui/button';
import { storyWallets } from '@/stories/fixtures/nfts';
import { WalletSelector } from './wallet-selector';

const meta = {
  title: 'Marketplace/Checkout/WalletSelector',
  component: WalletSelector,
  globals: { viewport: { value: 'desktop1440' } },
  decorators: [(Story) => <div className="max-w-lg">{Story()}</div>],
  args: { wallets: storyWallets, value: 'w-primary', onChange: fn(), label: 'Carteira conectada' },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return (
      <WalletSelector
        {...args}
        value={value}
        onChange={(id) => {
          setValue(id);
          args.onChange(id);
        }}
      />
    );
  },
} satisfies Meta<typeof WalletSelector>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Setas movem entre as carteiras (radiogroup). */
export const Desktop: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('radio', { name: /Principal/ }).focus();
    // Tecla segurada como numa pessoa real: o Radix seleciona quando o foco chega.
    await userEvent.keyboard('{ArrowDown>}');
    await waitFor(() => expect(args.onChange).toHaveBeenCalledWith('w-secondary'));
    await userEvent.keyboard('{/ArrowDown}');
  },
};

/** Mobile: carteira conectada com menu ⋮ (frame de pagamento mobile). */
export const MobileConnected: Story = {
  globals: { viewport: { value: 'mobile390' } },
  args: {
    status: 'Conectada',
    menuFor: (wallet) => (
      <Button variant="ghost" size="icon" aria-label={`Ações da carteira ${wallet.label}`}>
        <MoreVertical />
      </Button>
    ),
  },
};

export const NoneSelected: Story = { args: { value: null } };
