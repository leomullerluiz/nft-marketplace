import type { Meta, StoryObj } from '@storybook/react-vite';
import { Heart } from 'lucide-react';
import { expect, within } from 'storybook/test';
import { Button } from '@/components/ui/button';
import { MobileTopBar } from './mobile-top-bar';

const meta = {
  title: 'Layout/MobileTopBar',
  component: MobileTopBar,
  parameters: { layout: 'fullscreen' },
  globals: { viewport: { value: 'mobile390' } },
  args: { title: 'Carrinho', backTo: '/' },
} satisfies Meta<typeof MobileTopBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('link', { name: 'Voltar' })).toHaveAttribute(
      'href',
      '/',
    );
  },
};

/** Sem destino: volta no histórico. */
export const HistoryBack: Story = { args: { title: 'Entrar', backTo: undefined } };

/** Detalhe do NFT: ação de favoritar à direita. */
export const WithAction: Story = {
  args: {
    title: 'Detalhes',
    action: (
      <Button variant="ghost" size="icon" aria-label="Adicionar à lista de interesse">
        <Heart />
      </Button>
    ),
  },
};
