import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { storyNft, storyNfts, storyPromoNft } from '@/stories/fixtures/nfts';
import { NftCard, NftCardSkeleton } from './nft-card';

const meta = {
  title: 'Marketplace/Catalog/NftCard',
  component: NftCard,
  decorators: [(Story) => <div className="w-64">{Story()}</div>],
  args: { nft: storyNft, onAddToCart: fn(), onFavorite: fn() },
} satisfies Meta<typeof NftCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Preço anterior riscado, anunciado como "Preço anterior". */
export const OnSale: Story = { args: { nft: storyPromoNft } };

export const Rare: Story = { args: { nft: storyNfts[8]! } };

/** Ações também pelo teclado: aparecem no foco (`focus-within`). */
export const HoverActions: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    const cart = canvas.getByRole('button', { name: `Adicionar ${storyNft.name} ao carrinho` });
    await expect(cart).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onAddToCart).toHaveBeenCalledWith(storyNft);
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: `Favoritar ${storyNft.name}` })).toHaveFocus();
  },
};

export const Favorited: Story = { args: { isFavorite: true } };

export const NotFavorited: Story = { args: { isFavorite: false } };

/** Favoritar em andamento (`aria-busy` no coração). */
export const Pending: Story = {
  args: { isFavorite: true, favoritePending: true, variant: 'mobile' },
  decorators: [(Story) => <div className="w-44">{Story()}</div>],
};

export const Mobile: Story = {
  args: { variant: 'mobile', nft: storyPromoNft },
  decorators: [(Story) => <div className="w-44">{Story()}</div>],
};

export const Compact: Story = {
  args: { variant: 'compact' },
  decorators: [(Story) => <div className="w-40">{Story()}</div>],
};

export const Loading: Story = { render: () => <NftCardSkeleton /> };
