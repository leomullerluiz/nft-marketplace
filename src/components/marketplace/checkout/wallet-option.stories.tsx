import type { Meta, StoryObj } from '@storybook/react-vite';
import { MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RadioGroup } from '@/components/ui/radio-group';
import { storyWallets } from '@/stories/fixtures/nfts';
import { WalletOption } from './wallet-option';

const meta = {
  title: 'Marketplace/Checkout/WalletOption',
  component: WalletOption,
  decorators: [
    (Story, ctx) => (
      <RadioGroup
        aria-label="Carteira"
        value={ctx.args.selected ? ctx.args.wallet.id : ''}
        className="max-w-lg"
      >
        {Story()}
      </RadioGroup>
    ),
  ],
  args: { wallet: storyWallets[0]!, selected: false },
} satisfies Meta<typeof WalletOption>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Borda Primary e texto "Selecionada" (não só cor). */
export const Selected: Story = { args: { selected: true } };

export const MobileWithMenu: Story = {
  globals: { viewport: { value: 'mobile390' } },
  args: {
    wallet: storyWallets[1]!,
    menu: (
      <Button variant="ghost" size="icon" aria-label="Ações da carteira Reserva">
        <MoreVertical />
      </Button>
    ),
  },
};
