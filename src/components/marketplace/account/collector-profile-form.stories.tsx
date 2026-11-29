import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import type { CollectorProfileOutput } from './account-schemas';
import { CollectorProfileForm } from './collector-profile-form';
import type { AccountSubmitResult } from './types';

type Submit = (values: CollectorProfileOutput) => Promise<AccountSubmitResult>;

const meta = {
  title: 'Marketplace/Account/CollectorProfileForm',
  component: CollectorProfileForm,
  globals: { viewport: { value: 'desktop1440' } },
  decorators: [(Story) => <div className="max-w-3xl">{Story()}</div>],
  args: {
    defaultValues: {
      displayName: 'Ana Lima',
      username: 'ana',
      email: 'ana@kurio.dev',
      ensName: 'ana.kurio',
      walletNickname: 'Principal',
    },
    onSubmit: fn<Submit>(async () => ({ ok: true })),
  },
} satisfies Meta<typeof CollectorProfileForm>;

export default meta;
type Story = StoryObj<typeof meta>;

const field = (canvas: ReturnType<typeof within>, name: string) =>
  canvas.getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });

/** "Salvar" só habilita com alterações. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    await userEvent.type(field(canvas, 'Apelido da carteira'), ' 2');
    await expect(canvas.getByRole('button', { name: 'Salvar' })).toBeEnabled();
  },
};

/** Erros do cliente e da API (`USERNAME_TAKEN`) ligados aos campos. */
export const FieldErrors: Story = {
  args: {
    onSubmit: fn<Submit>(async () => ({
      ok: false,
      fieldErrors: { username: 'Este nome de usuário já está em uso' },
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.clear(field(canvas, 'Nome de usuário'));
    await userEvent.type(field(canvas, 'Nome de usuário'), 'bruno');
    await userEvent.click(canvas.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(field(canvas, 'Nome de usuário')).toHaveFocus());
  },
};

export const Submitting: Story = { args: { pending: true } };
