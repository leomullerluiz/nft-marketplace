import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { LoginForm, type LoginFormProps } from './login-form';

type Submit = LoginFormProps['onSubmit'];

const meta = {
  title: 'Marketplace/Auth/LoginForm',
  component: LoginForm,
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
  args: { onSubmit: fn<Submit>(async () => ({ ok: true })) },
} satisfies Meta<typeof LoginForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Envio vazio: mensagens por campo e foco no primeiro inválido. */
export const ValidationErrors: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Entrar' }));
    const email = canvas.getByRole('textbox', { name: 'E-mail' });
    await waitFor(() => expect(email).toHaveFocus());
    await expect(email).toHaveAccessibleDescription('Informe um e-mail válido');
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const InvalidCredentials: Story = {
  args: {
    onSubmit: fn<Submit>(async () => ({ ok: false, message: 'E-mail ou senha incorretos' })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole('textbox', { name: 'E-mail' }), 'ana@kurio.dev');
    await userEvent.type(canvas.getByLabelText(/^Senha/, { selector: 'input' }), 'errada');
    await userEvent.click(canvas.getByRole('button', { name: 'Entrar' }));
    // O LiveRegion global também é um `alert`: procura pela mensagem.
    const message = await canvas.findByText('E-mail ou senha incorretos');
    await expect(message.closest('[role="alert"]')).toHaveFocus();
  },
};

export const Submitting: Story = { args: { pending: true } };
