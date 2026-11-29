import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { storyNftDetail } from '@/stories/fixtures/nfts';
import { EditionSelector } from './edition-selector';

const meta = {
  title: 'Marketplace/Product/EditionSelector',
  component: EditionSelector,
  args: { editions: storyNftDetail.editions, value: '1-50', onChange: fn() },
} satisfies Meta<typeof EditionSelector>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Setas pulam a edição esgotada. */
export const Default: Story = {
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return (
      <EditionSelector
        {...args}
        value={value}
        onChange={(id) => {
          setValue(id);
          args.onChange(id);
        }}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('radio', { name: '1/50' }).focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(canvas.getByRole('radio', { name: '1/10' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    // 1/1 está esgotada: o foco vai direto para ABERTA (fim da lista).
    await expect(canvas.getByRole('radio', { name: 'ABERTA' })).toHaveFocus();
  },
};

export const SoldOutEdition: Story = { args: { value: '1-1' } };
