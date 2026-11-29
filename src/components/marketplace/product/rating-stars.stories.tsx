import type { Meta, StoryObj } from '@storybook/react-vite';
import { RatingStars } from './rating-stars';

const meta = {
  title: 'Marketplace/Product/RatingStars',
  component: RatingStars,
  args: { value: 4.8, count: 19 },
} satisfies Meta<typeof RatingStars>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** Pill do mobile: "★ 4.8 (19)". */
export const Compact: Story = { args: { compact: true } };
