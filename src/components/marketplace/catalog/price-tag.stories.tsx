import type { Meta, StoryObj } from '@storybook/react-vite';
import { eth } from '@/lib/eth';
import { PriceTag } from './price-tag';

const meta = {
  title: 'Marketplace/Catalog/PriceTag',
  component: PriceTag,
  args: { value: eth('1.19') },
} satisfies Meta<typeof PriceTag>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const OnSale: Story = { args: { value: eth('1.99'), oldValue: eth('2.29') } };
export const Large: Story = { args: { value: eth('26.846'), size: 'lg' } };
/** Mais de 6 casas: truncado, valor completo no `title`. */
export const Truncated: Story = { args: { value: eth('0.123456789') } };
