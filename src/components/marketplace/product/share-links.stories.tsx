import type { Meta, StoryObj } from '@storybook/react-vite';
import { ShareLinks } from './share-links';

const meta = {
  title: 'Marketplace/Product/ShareLinks',
  component: ShareLinks,
  args: { url: 'https://kurio.example/nft/emerald-ape-042', title: 'Emerald Ape #042' },
} satisfies Meta<typeof ShareLinks>;

export default meta;
type Story = StoryObj<typeof meta>;

/** LinkedIn, e-mail e X abrem em nova aba (anunciado); copiar confirma em texto. */
export const Default: Story = {};
