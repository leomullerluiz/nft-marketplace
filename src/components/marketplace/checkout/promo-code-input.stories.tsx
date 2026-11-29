import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { PromoCodeInput } from './promo-code-input';

const meta = {
  title: 'Marketplace/Checkout/PromoCodeInput',
  component: PromoCodeInput,
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
  args: { onApply: fn(async () => true), onRemove: fn() },
} satisfies Meta<typeof PromoCodeInput>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Enter aplica. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.type(
      within(canvasElement).getByRole('textbox', { name: 'Código promocional' }),
      'KURIO10{Enter}',
    );
    await expect(args.onApply).toHaveBeenCalledWith('KURIO10');
  },
};

export const Applied: Story = { args: { appliedCode: 'KURIO10' } };

export const Invalid: Story = { args: { error: 'Código promocional inválido.' } };

export const Submitting: Story = { args: { pending: true } };
