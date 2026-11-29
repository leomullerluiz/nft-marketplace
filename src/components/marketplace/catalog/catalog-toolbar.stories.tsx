import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { CatalogToolbar } from './catalog-toolbar';

const meta = {
  title: 'Marketplace/Catalog/CatalogToolbar',
  component: CatalogToolbar,
  globals: { viewport: { value: 'desktop1440' } },
  args: {
    tab: 'todos',
    sort: 'recentes',
    onTabChange: fn(),
    onSortChange: fn(),
    children: <p className="text-body text-muted-foreground">Resultados aqui.</p>,
  },
} satisfies Meta<typeof CatalogToolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Abas com ativação manual: setas movem o foco, Enter ativa. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('tab', { name: 'Todos os NFTs' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(args.onTabChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    await expect(args.onTabChange).toHaveBeenCalledWith('novos');
  },
};

export const Mobile: Story = { globals: { viewport: { value: 'mobile390' } } };
