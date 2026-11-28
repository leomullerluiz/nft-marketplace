import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Label } from './label';
import { RadioGroup, RadioGroupItem } from './radio-group';

const wallets = [
  { value: 'metamask', label: 'MetaMask' },
  { value: 'coinbase', label: 'Coinbase Wallet' },
  { value: 'walletconnect', label: 'WalletConnect' },
];

function WalletChoice(props: { defaultValue?: string; disabledValue?: string }) {
  return (
    <RadioGroup
      aria-label="Carteira e rede"
      defaultValue={props.defaultValue}
      className="grid max-w-xs gap-3"
    >
      {wallets.map((wallet) => (
        <div key={wallet.value} className="flex items-center gap-3">
          <RadioGroupItem
            id={wallet.value}
            value={wallet.value}
            disabled={wallet.value === props.disabledValue}
          />
          <Label htmlFor={wallet.value}>{wallet.label}</Label>
        </div>
      ))}
    </RadioGroup>
  );
}

const meta = {
  title: 'UI/RadioGroup',
  component: WalletChoice,
} satisfies Meta<typeof WalletChoice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unselected: Story = {};

export const Selected: Story = { args: { defaultValue: 'coinbase' } };

export const WithDisabled: Story = {
  args: { defaultValue: 'metamask', disabledValue: 'coinbase' },
};

/** Setas movem e selecionam; item desabilitado é pulado. */
export const KeyboardNavigation: Story = {
  args: { defaultValue: 'metamask', disabledValue: 'coinbase' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('radio', { name: 'MetaMask' }).focus();
    // Segura a seta como uma tecla física: o Radix move o foco num setTimeout e só
    // seleciona se a seta ainda estiver pressionada (soltar na hora não seleciona).
    await userEvent.keyboard('{ArrowDown>}');
    const walletConnect = canvas.getByRole('radio', { name: 'WalletConnect' });
    await waitFor(() => expect(walletConnect).toHaveFocus());
    await waitFor(() => expect(walletConnect).toBeChecked());
    await userEvent.keyboard('{/ArrowDown}');
    await expect(canvas.getByRole('radio', { name: 'MetaMask' })).not.toBeChecked();
  },
};
