import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { eth } from '@/lib/eth';
import { PriceRangeFilter } from './price-range-filter';

const meta = {
  title: 'Marketplace/Catalog/PriceRangeFilter',
  component: PriceRangeFilter,
  decorators: [(Story) => <div className="w-[300px]">{Story()}</div>],
  args: { bounds: { min: eth('0.02'), max: eth('12.3') }, value: {}, onApply: fn() },
} satisfies Meta<typeof PriceRangeFilter>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Teclado: setas movem os polegares; Aplicar emite a faixa. */
export const Keyboard: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('slider', { name: 'Preço mínimo' }).focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    await expect(canvas.getByLabelText('Mínimo (ETH)')).toHaveValue('0.05');
    await userEvent.click(canvas.getByRole('button', { name: 'Aplicar' }));
    await expect(args.onApply).toHaveBeenCalledWith('0.05', undefined);
  },
};

export const InvalidRange: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.clear(canvas.getByLabelText('Mínimo (ETH)'));
    await userEvent.type(canvas.getByLabelText('Mínimo (ETH)'), '9');
    await userEvent.clear(canvas.getByLabelText('Máximo (ETH)'));
    await userEvent.type(canvas.getByLabelText('Máximo (ETH)'), '1{Enter}');
    await expect(
      canvas.getByText('O preço mínimo não pode ser maior que o máximo.'),
    ).toHaveAttribute('role', 'alert');
  },
};

export const Applied: Story = { args: { value: { min: eth('0.5'), max: eth('3') } } };
