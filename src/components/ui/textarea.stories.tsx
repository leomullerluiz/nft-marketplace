import type { Meta, StoryObj } from '@storybook/react-vite';
import { Label } from './label';
import { Textarea } from './textarea';

const meta = {
  title: 'UI/Textarea',
  component: Textarea,
  args: {
    id: 'observacao',
    placeholder: 'Conte algo sobre sua coleção (opcional)',
    maxLength: 280,
  },
  decorators: [
    (Story) => (
      <div className="grid max-w-md gap-2">
        <Label htmlFor="observacao">Observação do colecionador</Label>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Filled: Story = {
  args: { defaultValue: 'Coleciono arte generativa desde 2021.' },
};

export const Invalid: Story = {
  args: { 'aria-invalid': true, defaultValue: 'x' },
};

export const Disabled: Story = { args: { disabled: true } };
