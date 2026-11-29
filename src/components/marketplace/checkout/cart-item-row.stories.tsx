import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Table, TableBody } from '@/components/ui/table';
import { eth } from '@/lib/eth';
import { storyCartItem } from '@/stories/fixtures/nfts';
import { CartItemRow } from './cart-item-row';

const meta = {
  title: 'Marketplace/Checkout/CartItemRow',
  component: CartItemRow,
  globals: { viewport: { value: 'desktop1440' } },
  args: {
    item: storyCartItem(),
    lineTotal: eth('2.38'),
    onQuantityChange: fn(),
    onRemove: fn(),
  },
  decorators: [
    (Story, ctx) =>
      ctx.args.variant === 'card' ? (
        <div className="max-w-sm">{Story()}</div>
      ) : (
        <Table>
          <TableBody>{Story()}</TableBody>
        </Table>
      ),
  ],
} satisfies Meta<typeof CartItemRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Row: Story = {};

export const Card: Story = {
  args: { variant: 'card' },
  globals: { viewport: { value: 'mobile390' } },
};

/** Preço mudou desde que entrou no carrinho. */
export const PriceChanged: Story = {
  args: {
    item: storyCartItem({
      unitPrice: eth('1.31'),
      issues: [{ code: 'PRICE_CHANGED', previousPrice: eth('1.19'), currentPrice: eth('1.31') }],
    }),
  },
};

/** Restam menos unidades que a quantidade: "Ajustar para 2". */
export const InsufficientAvailability: Story = {
  args: {
    item: storyCartItem({
      quantity: 3,
      available: 2,
      issues: [{ code: 'INSUFFICIENT_AVAILABILITY', requested: 3, available: 2 }],
    }),
  },
};

export const SoldOut: Story = {
  args: {
    item: storyCartItem({ available: 0, issues: [{ code: 'EDITION_SOLD_OUT' }] }),
  },
};

/** Quantidade alterada aguardando o servidor: total com shimmer e `aria-busy`. */
export const Updating: Story = { args: { updating: true } };
