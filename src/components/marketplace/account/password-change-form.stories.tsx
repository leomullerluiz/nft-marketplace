import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import type { ChangePasswordInput } from '@/contracts';
import { PasswordChangeForm } from './password-change-form';
import type { AccountSubmitResult } from './types';

type Submit = (values: ChangePasswordInput) => Promise<AccountSubmitResult>;

const meta = {
  title: 'Marketplace/Account/PasswordChangeForm',
  component: PasswordChangeForm,
  decorators: [(Story) => <div className="max-w-3xl">{Story()}</div>],
  globals: { viewport: { value: 'desktop1440' } },
  args: { onSubmit: fn<Submit>(async () => ({ ok: true })) },
} satisfies Meta<typeof PasswordChangeForm>;

export default meta;
type Story = StoryObj<typeof meta>;

const field = (canvas: ReturnType<typeof within>, name: string) =>
  canvas.getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });

export const Default: Story = {};

/** `CURRENT_PASSWORD_INVALID` da API: erro no campo "Senha atual", com foco. */
export const CurrentInvalid: Story = {
  args: {
    onSubmit: fn<Submit>(async () => ({
      ok: false,
      fieldErrors: { currentPassword: 'A senha atual está incorreta' },
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvas, 'Senha atual'), 'errada');
    await userEvent.type(field(canvas, 'Nova senha'), 'Nova@2026x');
    await userEvent.type(field(canvas, 'Confirmar nova senha'), 'Nova@2026x');
    await userEvent.click(canvas.getByRole('button', { name: 'Alterar senha' }));
    await waitFor(() => expect(field(canvas, 'Senha atual')).toHaveFocus());
  },
};

/** Senha fraca: requisitos pendentes em texto e erro no envio. */
export const Weak: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvas, 'Senha atual'), 'Kurio@2026');
    await userEvent.type(field(canvas, 'Nova senha'), 'abc');
    await userEvent.click(canvas.getByRole('button', { name: 'Alterar senha' }));
    await expect(canvas.getByText('Ao menos 8 caracteres')).toHaveTextContent('(pendente)');
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};
