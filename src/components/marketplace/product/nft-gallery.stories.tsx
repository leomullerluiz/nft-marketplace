import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { storyNftDetail } from '@/stories/fixtures/nfts';
import { NftGallery } from './nft-gallery';

const meta = {
  title: 'Marketplace/Product/NftGallery',
  component: NftGallery,
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
  args: { images: storyNftDetail.gallery, name: storyNftDetail.name },
} satisfies Meta<typeof NftGallery>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Troca de miniatura (`aria-pressed`) e arte principal com `alt`. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Imagem 3 de 4' }));
    await expect(canvas.getByRole('button', { name: 'Imagem 3 de 4' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(
      canvas.getByRole('img', { name: storyNftDetail.gallery[2]!.alt }),
    ).toBeInTheDocument();
  },
};

export const Mobile: Story = {
  args: { variant: 'mobile' },
  globals: { viewport: { value: 'mobile390' } },
};
