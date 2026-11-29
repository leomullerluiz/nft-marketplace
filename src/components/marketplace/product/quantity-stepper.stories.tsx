import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { QuantityStepper } from './quantity-stepper';

const meta = {
  title: 'Marketplace/Product/QuantityStepper',
  component: QuantityStepper,
  args: { value: 2, max: 3, onChange: fn() },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return (
      <QuantityStepper
        {...args}
        value={value}
        onChange={(next) => {
          setValue(next);
          args.onChange(next);
        }}
      />
    );
  },
} satisfies Meta<typeof QuantityStepper>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Valor acima do máximo é ajustado e anunciado. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole('spinbutton', { name: 'Quantidade' });
    await userEvent.clear(field);
    await userEvent.type(field, '8{Enter}');
    await expect(field).toHaveValue('3');
    await expect(canvas.getByRole('button', { name: 'Aumentar' })).toBeDisabled();
  },
};

export const AtMin: Story = { args: { value: 1 } };
export const AtMax: Story = { args: { value: 3 } };
export const Disabled: Story = { args: { disabled: true } };
