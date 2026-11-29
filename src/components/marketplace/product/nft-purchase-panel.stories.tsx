import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { storyNftDetail } from '@/stories/fixtures/nfts';
import { NftPurchasePanel } from './nft-purchase-panel';

const edition = (id: string) => storyNftDetail.editions.find((item) => item.id === id);

const meta = {
  title: 'Marketplace/Product/NftPurchasePanel',
  component: NftPurchasePanel,
  globals: { viewport: { value: 'desktop1440' } },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
  args: {
    nft: storyNftDetail,
    variant: 'desktop',
    selectedEdition: edition('1-50'),
    onSelectEdition: fn(),
    quantity: 1,
    maxQuantity: 3,
    onQuantityChange: fn(),
    inCartQuantity: 0,
    unavailableReason: null,
    pendingAction: null,
    onBuy: fn(),
    onAddToCart: fn(),
    onFavorite: fn(),
    shareUrl: 'https://kurio.example/nft/emerald-ape-042',
  },
} satisfies Meta<typeof NftPurchasePanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Edição esgotada vinda da URL: alerta e compra desabilitada. */
export const SoldOutEdition: Story = {
  args: { selectedEdition: edition('1-1'), unavailableReason: 'sold-out', maxQuantity: 0 },
};

/** O máximo da edição já está no carrinho. */
export const CartLimit: Story = {
  args: { inCartQuantity: 3, maxQuantity: 0, unavailableReason: 'cart-limit' },
};

export const Adding: Story = { args: { pendingAction: 'add' } };

/** Painel arredondado + barra fixa inferior com quantidade e compra. */
export const Mobile: Story = {
  args: { variant: 'mobile', isFavorite: true },
  globals: { viewport: { value: 'mobile390' } },
  decorators: [(Story) => <div className="pb-32">{Story()}</div>],
};
