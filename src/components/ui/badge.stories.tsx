import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './badge';

const meta = {
  title: 'UI/Badge',
  component: Badge,
  args: { children: 'Novo' },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['default', 'secondary', 'outline', 'destructive', 'counter', 'rare'],
    },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Secondary: Story = { args: { variant: 'secondary', children: 'Polygon' } };

export const Outline: Story = { args: { variant: 'outline', children: 'METAMASK' } };

/** Contador do carrinho (o botão do header leva o nome acessível "Carrinho, 3 itens"). */
export const Counter: Story = { args: { variant: 'counter', children: '3' } };

/** Selo "RARO" dos cards. */
export const Rare: Story = { args: { variant: 'rare', children: 'Raro' } };

export const Destructive: Story = { args: { variant: 'destructive', children: 'Recusado' } };
