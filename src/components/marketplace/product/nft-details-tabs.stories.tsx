import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { storyNftDetail } from '@/stories/fixtures/nfts';
import { NftDetailsTabs } from './nft-details-tabs';

const meta = {
  title: 'Marketplace/Product/NftDetailsTabs',
  component: NftDetailsTabs,
  globals: { viewport: { value: 'desktop1440' } },
  args: { nft: storyNftDetail },
} satisfies Meta<typeof NftDetailsTabs>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Teclado: setas trocam de aba; avaliações com nota em texto. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('tab', { name: 'Detalhes do NFT' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(
      canvas.getByRole('tab', { name: 'Avaliações de colecionadores (19)' }),
    ).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getByText('Mostrando 2 de 19 avaliações.')).toBeInTheDocument();
  },
};
