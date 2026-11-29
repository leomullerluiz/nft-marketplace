import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { RealtimeChangeBanner } from './realtime-change-banner';

const meta = {
  title: 'Marketplace/Feedback/RealtimeChangeBanner',
  component: RealtimeChangeBanner,
  args: { onDismiss: fn(), changes: [] },
} satisfies Meta<typeof RealtimeChangeBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PriceUp: Story = {
  args: {
    changes: [{ id: 1, messages: ['O preço de Emerald Ape #042 mudou de 1.19 para 1.31 ETH.'] }],
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('region', { name: 'Atualizações em tempo real' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Dispensar aviso' }));
    await expect(args.onDismiss).toHaveBeenCalledWith(1);
  },
};

export const PriceDown: Story = {
  args: {
    changes: [{ id: 2, messages: ['O preço de Neon Koi #007 mudou de 2.4 para 1.95 ETH.'] }],
  },
};

export const SoldOut: Story = {
  args: {
    changes: [
      {
        id: 3,
        messages: [
          'O preço de Emerald Ape #042 mudou de 1.19 para 1.31 ETH.',
          'A edição 1/50 de Emerald Ape #042 esgotou.',
        ],
      },
    ],
  },
};

/** Até 3 avisos, o mais recente no topo. */
export const Multiple: Story = {
  args: {
    changes: [
      { id: 6, messages: ['A edição 1/10 de Pixel Owl #311 esgotou.'] },
      { id: 5, messages: ['A disponibilidade de Neon Koi #007 mudou. Confira o carrinho.'] },
      { id: 4, messages: ['O preço de Emerald Ape #042 mudou de 1.19 para 1.31 ETH.'] },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getAllByRole('button', { name: 'Dispensar aviso' }),
    ).toHaveLength(3);
  },
};

/** Sem avisos, nada é renderizado. */
export const Empty: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole('region', { name: 'Atualizações em tempo real' }),
    ).toBeNull();
  },
};
