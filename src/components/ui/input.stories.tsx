import type { Meta, StoryObj } from '@storybook/react-vite';
import { Eye, EyeOff, Search } from 'lucide-react';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { Button } from './button';
import { Input } from './input';
import { Label } from './label';

const meta = {
  title: 'UI/Input',
  component: Input,
  args: { placeholder: 'voce@kurio.dev', 'aria-label': 'E-mail' },
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const Filled: Story = { args: { defaultValue: 'ana@kurio.dev' } };

/** Foco: borda Primary + anel. */
export const Focus: Story = {
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox');
    await userEvent.click(input);
    await expect(input).toHaveFocus();
  },
};

/** Erro: borda Error, mensagem em texto acessível ligada ao campo. */
export const Error: Story = {
  render: () => (
    <div className="grid gap-2">
      <Label htmlFor="email-erro" required>
        E-mail
      </Label>
      <Input
        id="email-erro"
        type="email"
        defaultValue="ana@"
        aria-required="true"
        aria-invalid="true"
        aria-describedby="email-erro-msg"
      />
      <p id="email-erro-msg" className="text-caption text-destructive-text">
        Informe um e-mail válido
      </p>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox', { name: 'E-mail' });
    await expect(input).toBeInvalid();
    await expect(input).toHaveAccessibleDescription('Informe um e-mail válido');
  },
};

export const Disabled: Story = { args: { disabled: true, defaultValue: 'Campo bloqueado' } };

export const WithIcon: Story = {
  args: {
    'aria-label': 'Explorar coleções',
    placeholder: 'Explorar coleções',
    endAdornment: <Search aria-hidden="true" className="size-4" />,
  },
};

function PasswordField() {
  const [visible, setVisible] = useState(false);
  return (
    <div className="grid gap-2">
      <Label htmlFor="senha">Senha</Label>
      <Input
        id="senha"
        type={visible ? 'text' : 'password'}
        defaultValue="Kurio@2026"
        autoComplete="current-password"
        endAdornment={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
            aria-pressed={visible}
            onClick={() => setVisible((v) => !v)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </Button>
        }
      />
    </div>
  );
}

/** Adorno interativo à direita (base do `PasswordInput` da SPEC-09). */
export const PasswordVisible: Story = {
  render: () => <PasswordField />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText('Senha');
    await expect(input).toHaveAttribute('type', 'password');
    await userEvent.click(canvas.getByRole('button', { name: 'Mostrar senha' }));
    await expect(input).toHaveAttribute('type', 'text');
    await expect(canvas.getByRole('button', { name: 'Ocultar senha' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  },
};
