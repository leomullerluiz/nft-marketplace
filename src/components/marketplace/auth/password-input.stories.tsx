import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Label } from '@/components/ui/label';
import { PasswordInput } from './password-input';

const meta = {
  title: 'Marketplace/Auth/PasswordInput',
  component: PasswordInput,
  render: (args) => (
    <div className="grid max-w-sm gap-2">
      <Label htmlFor="senha">Senha</Label>
      <PasswordInput id="senha" {...args} />
    </div>
  ),
  args: { defaultValue: 'Kurio@2026', autoComplete: 'current-password' },
} satisfies Meta<typeof PasswordInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Hidden: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText('Senha');
    await expect(input).toHaveAttribute('type', 'password');
    await userEvent.click(canvas.getByRole('button', { name: 'Mostrar senha' }));
    await expect(input).toHaveAttribute('type', 'text');
    await expect(canvas.getByRole('button', { name: 'Mostrar senha' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  },
};

export const Visible: Story = { args: { defaultVisible: true } };

export const Disabled: Story = { args: { disabled: true } };
