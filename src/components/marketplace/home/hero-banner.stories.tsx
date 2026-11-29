import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { storyNfts } from '@/stories/fixtures/nfts';
import { HeroBanner } from './hero-banner';

const slides = storyNfts
  .slice(0, 3)
  .map((nft) => ({ id: nft.id, name: nft.name, image: nft.image }));

const meta = {
  title: 'Marketplace/Home/HeroBanner',
  component: HeroBanner,
  parameters: { layout: 'padded' },
  globals: { viewport: { value: 'desktop1440' } },
  args: { slides, onExplore: fn() },
} satisfies Meta<typeof HeroBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Indicadores são botões ("Slide 2 de 3"); troca automática pausável. */
export const Desktop: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Slide 2 de 3' }));
    await expect(canvas.getByRole('button', { name: 'Slide 2 de 3' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await userEvent.click(canvas.getAllByRole('button', { name: 'Explorar' })[0]!);
    await expect(args.onExplore).toHaveBeenCalled();
  },
};

export const Mobile: Story = { globals: { viewport: { value: 'mobile390' } } };

export const Loading: Story = { args: { slides: undefined } };
