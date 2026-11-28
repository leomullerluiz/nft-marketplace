import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { SignUpForm } from './sign-up-form';

const meta = {
  title: 'Marketplace/Auth/SignUpForm',
  component: SignUpForm,
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
  args: { onSubmit: fn(async () => ({ ok: true as const })) },
} satisfies Meta<typeof SignUpForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Requisitos da senha em texto, atualizados ao digitar; senhas diferentes. */
export const PasswordMismatch: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = (name: string) =>
      canvas.getByLabelText(new RegExp(`^${name}\\*?$`), { selector: 'input' });
    await userEvent.type(input('Nome de usuário'), 'nova_conta');
    await userEvent.type(input('E-mail'), 'nova@kurio.dev');
    await userEvent.type(input('Senha'), 'Senha@123');
    await expect(canvas.getByText('Ao menos um símbolo')).toHaveTextContent('(atendido)');
    await userEvent.type(input('Confirmar senha'), 'Senha@124');
    await userEvent.click(canvas.getByRole('button', { name: 'Criar conta' }));
    await expect(input('Confirmar senha')).toHaveAccessibleDescription('As senhas não conferem');
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const Submitting: Story = { args: { pending: true } };
