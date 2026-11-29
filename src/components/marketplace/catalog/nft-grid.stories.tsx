import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';
import { storyNfts } from '@/stories/fixtures/nfts';
import { NftCard } from './nft-card';
import { NftGrid } from './nft-grid';

const meta = {
  title: 'Marketplace/Catalog/NftGrid',
  component: NftGrid,
  parameters: { layout: 'padded' },
  globals: { viewport: { value: 'desktop1440' } },
  args: {
    items: storyNfts.slice(0, 9),
    view: 'success',
    renderItem: (nft) => <NftCard nft={nft} onAddToCart={fn()} />,
    empty: {
      title: 'Nenhum NFT encontrado para esses filtros',
      action: { label: 'Limpar filtros', onClick: fn() },
    },
    error: { message: 'Algo deu errado do nosso lado.', onRetry: fn() },
  },
  decorators: [(Story) => <div className="max-w-[860px]">{Story()}</div>],
} satisfies Meta<typeof NftGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop3Cols: Story = {};

/** 2 colunas com a 2ª deslocada (só visual; a ordem do DOM não muda). */
export const MobileMasonry: Story = {
  globals: { viewport: { value: 'mobile390' } },
  args: {
    masonry: true,
    items: storyNfts.slice(0, 6),
    renderItem: (nft) => <NftCard nft={nft} variant="mobile" onFavorite={fn()} />,
  },
};

export const Loading: Story = {
  args: { view: 'loading' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Carregando NFTs…').parentElement).toHaveAttribute(
      'aria-busy',
      'true',
    );
  },
};

export const Empty: Story = {
  args: { view: 'empty', items: [] },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('button', { name: 'Limpar filtros' }),
    ).toBeInTheDocument();
  },
};

export const Error: Story = {
  args: { view: 'error', items: [] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await canvas.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(args.error?.onRetry).toHaveBeenCalled();
  },
};

/** Troca de filtro: grade anterior esmaecida, `aria-busy`, sem skeleton. */
export const Refreshing: Story = {
  args: { isRefreshing: true },
  // Estado transitório (troca de filtro): o esmaecimento é proposital e o
  // conteúdo está marcado com `aria-busy`.
  parameters: { a11y: { config: { rules: [{ id: 'color-contrast', enabled: false }] } } },
};
