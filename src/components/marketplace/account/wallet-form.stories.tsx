import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import type { WalletFormOutput } from './account-schemas';
import type { AccountSubmitResult } from './types';
import { WalletForm } from './wallet-form';

type Submit = (values: WalletFormOutput) => Promise<AccountSubmitResult>;

const meta = {
  title: 'Marketplace/Account/WalletForm',
  component: WalletForm,
  globals: { viewport: { value: 'desktop1440' } },
  decorators: [(Story) => <div className="max-w-3xl">{Story()}</div>],
  args: { onSubmit: fn<Submit>(async () => ({ ok: true })) },
} satisfies Meta<typeof WalletForm>;

export default meta;
type Story = StoryObj<typeof meta>;

const field = (canvas: ReturnType<typeof within>, name: string) =>
  canvas.getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });

export const Empty: Story = {};

export const Filled: Story = {
  args: {
    defaultValues: {
      label: 'Principal',
      provider: 'metamask',
      network: 'ethereum',
      address: '0xA91F3b5C7d9E0f1A2b3C4d5E6f7A8b9C0d1EE82C',
      ensName: 'nova.kurio',
    },
  },
};

/** Endereço fora do formato da rede: erro ligado ao campo, foco nele. */
export const InvalidAddress: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvas, 'Apelido'), 'Minha');
    await userEvent.type(field(canvas, 'Endereço da carteira'), '0x123');
    await userEvent.click(canvas.getByRole('button', { name: 'Salvar carteira' }));
    await waitFor(() => expect(field(canvas, 'Endereço da carteira')).toHaveFocus());
    await expect(field(canvas, 'Endereço da carteira')).toHaveAccessibleDescription(
      'Informe um endereço 0x com 40 caracteres hexadecimais',
    );
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const Submitting: Story = { args: { pending: true } };
