import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { eth } from '@/lib/eth';
import { storyFacets } from '@/stories/fixtures/nfts';
import { FilterSidebar } from './filter-sidebar';

const meta = {
  title: 'Marketplace/Catalog/FilterSidebar',
  component: FilterSidebar,
  decorators: [(Story) => <div className="w-[300px]">{Story()}</div>],
  args: {
    facets: storyFacets,
    collections: [],
    networks: [],
    price: {},
    onToggleCollection: fn(),
    onToggleNetwork: fn(),
    onPriceApply: fn(),
  },
} satisfies Meta<typeof FilterSidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Música (65)' }));
    await expect(args.onToggleCollection).toHaveBeenCalledWith('musica');
  },
};

export const WithSelection: Story = { args: { collections: ['musica'], networks: ['polygon'] } };

/** Coleção + faixa de preço + rede ao mesmo tempo. */
export const Combined: Story = {
  args: {
    collections: ['musica', 'arte-digital'],
    networks: ['polygon'],
    price: { min: eth('0.3'), max: eth('2') },
  },
};

export const Loading: Story = { args: { facets: undefined } };
