import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { FavoriteButton } from './favorite-button';

const meta = {
  title: 'Marketplace/Catalog/FavoriteButton',
  component: FavoriteButton,
  args: { nftName: 'Emerald Ape #042', pressed: false, onToggle: fn() },
  render: function Render(args) {
    const [pressed, setPressed] = useState(args.pressed);
    return (
      <FavoriteButton
        {...args}
        pressed={pressed}
        onToggle={() => {
          setPressed((value) => !value);
          args.onToggle();
        }}
      />
    );
  },
} satisfies Meta<typeof FavoriteButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** `aria-pressed` alterna; o nome acompanha ("Remover … dos favoritos"). */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Favoritar Emerald Ape #042' }));
    await expect(
      canvas.getByRole('button', { name: 'Remover Emerald Ape #042 dos favoritos' }),
    ).toHaveAttribute('aria-pressed', 'true');
  },
};

export const Pressed: Story = { args: { pressed: true } };

/** Requisição em andamento: `aria-busy`; novos cliques continuam valendo. */
export const Pending: Story = { args: { pressed: true, pending: true } };

export const Disabled: Story = { args: { disabled: true } };

/** Versão com texto (painel do detalhe): "Favoritar" / "Favoritado". */
export const Labeled: Story = { args: { variant: 'labeled' } };
