import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { Slider } from './slider';

/** Faixa de preço do catálogo: 0,02 a 12,30 ETH, passo 0,01 (valores em centésimos). */
function PriceRange() {
  const [range, setRange] = useState([2, 1230]);
  const [min, max] = range as [number, number];
  return (
    <div className="grid max-w-xs gap-4">
      <Slider
        min={2}
        max={1230}
        step={1}
        value={range}
        onValueChange={setRange}
        thumbLabels={['Preço mínimo', 'Preço máximo']}
      />
      <p className="text-caption text-muted-foreground" aria-live="polite">
        Preço: {(min / 100).toFixed(2)} – {(max / 100).toFixed(2)} ETH
      </p>
    </div>
  );
}

const meta = {
  title: 'UI/Slider',
  component: PriceRange,
} satisfies Meta<typeof PriceRange>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Range: Story = {};

/** Dois polegares com nome próprio, operáveis por teclado. */
export const Keyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const minThumb = canvas.getByRole('slider', { name: 'Preço mínimo' });
    const maxThumb = canvas.getByRole('slider', { name: 'Preço máximo' });
    await expect(minThumb).toHaveAttribute('aria-valuenow', '2');

    minThumb.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    await expect(minThumb).toHaveAttribute('aria-valuenow', '5');

    maxThumb.focus();
    await userEvent.keyboard('{End}');
    await expect(maxThumb).toHaveAttribute('aria-valuenow', '1230');
    await expect(canvas.getByText(/Preço: 0.05 – 12.30 ETH/)).toBeInTheDocument();
  },
};
