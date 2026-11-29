import type { Meta, StoryObj } from '@storybook/react-vite';
import { PROMOS } from '@/content/home';
import { PromoCard } from './promo-card';

const meta = {
  title: 'Marketplace/Home/PromoCard',
  component: PromoCard,
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
  args: { promo: PROMOS[0]! },
} satisfies Meta<typeof PromoCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** "Explorar" leva ao catálogo já filtrado (`?aba=novos`). */
export const Genesis: Story = {};
export const Curated: Story = { args: { promo: PROMOS[1]! } };
