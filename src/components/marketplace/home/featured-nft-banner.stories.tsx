import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyPromoNft } from '@/stories/fixtures/nfts';
import { FeaturedNftBanner } from './featured-nft-banner';

const meta = {
  title: 'Marketplace/Home/FeaturedNftBanner',
  component: FeaturedNftBanner,
  decorators: [(Story) => <div className="w-[300px]">{Story()}</div>],
  args: { nft: storyPromoNft },
} satisfies Meta<typeof FeaturedNftBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Loading: Story = { args: { nft: undefined } };
